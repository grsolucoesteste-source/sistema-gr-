
'use server';
/**
 * @fileOverview Fluxo de backend para emissão/cancelamento de NF-e e NFC-e (FocusNFe).
 * Funções: emitNFe, emitNFCe, cancelNFe, inutilizarNumeracaoNFe.
 * Tipos: NFeData, NFCeData, FiscalNote, Sale, etc.
 */
import type { NFeData, NFeItem, FiscalNote, Sale, Inutilizacao, NFCeData } from '@/lib/types';
import { db } from '@/lib/firebase';
import { collection, doc, serverTimestamp, setDoc, updateDoc, getDoc, writeBatch, increment, addDoc } from "firebase/firestore";

// Entradas e saídas
export type EmitNFeInput = NFeData;
export type EmitNFCeInput = NFCeData;

export interface EmitNFeOutput {
  success: boolean;
  message: string;
  nfeData?: any;
}

export interface CancelNFeInput {
  nfeKey: string;
  justificativa: string;
  focusNfeToken?: string;
  noteId: string;
  saleId: string;
}

export interface CancelNFeOutput {
  success: boolean;
  message: string;
}

export interface InutilizarNFeInput {
  serie: number;
  numero_inicial: number;
  numero_final?: number;
  justificativa: string;
  focusNfeToken?: string;
  storeId: string;
}

export interface InutilizarNFeOutput {
  success: boolean;
  message: string;
}

// --- Validação dos dados de NF-e ---
function validateNFeData(data: NFeData): { isValid: boolean; message: string } {
  if (!data.focusNfeToken) return { isValid: false, message: 'Token da API Focus NFe não configurado. Verifique as Configurações Fiscais.' };
  if (!data.emitente.cnpj) return { isValid: false, message: 'CNPJ do emitente é obrigatório.' };
  if (!data.emitente.razaoSocial) return { isValid: false, message: 'Razão Social do emitente é obrigatória.' };
  if (!data.emitente.logradouro || !data.emitente.numero || !data.emitente.bairro || !data.emitente.cidade || !data.emitente.uf || !data.emitente.cep) {
    return { isValid: false, message: 'Endereço completo do emitente é obrigatório.'};
  }
  const isFinalCustomer = data.destinatario?.nomeRazaoSocial?.toUpperCase() === 'CONSUMIDOR FINAL';
  if (!data.destinatario?.nomeRazaoSocial) return { isValid: false, message: 'Nome/Razão Social do destinatário é obrigatório.' };
  if (!isFinalCustomer && !data.destinatario?.cpfCnpj) return { isValid: false, message: 'CPF/CNPJ do destinatário é obrigatório.' };
  if (!isFinalCustomer) {
    if (!data.destinatario.logradouro || !data.destinatario.numero || !data.destinatario.bairro || !data.destinatario.nomeMunicipio || !data.destinatario.uf || !data.destinatario.cep) {
      return { isValid: false, message: 'Endereço completo do destinatário é obrigatório.' };
    }
  }
  if (!data.itens || data.itens.length === 0) return { isValid: false, message: 'A nota deve ter pelo menos um item.' };
  for (const item of data.itens) {
    if (!item.descricao) return { isValid: false, message: `Produto '${item.codigoProduto}' sem descrição.` };
    if (!item.ncm) return { isValid: false, message: `NCM do produto '${item.descricao}' é obrigatório.` };
    if (!item.cfop) return { isValid: false, message: `CFOP do produto '${item.descricao}' é obrigatório.` };
    if (!item.cstIcms) return { isValid: false, message: `CST/CSOSN do produto '${item.descricao}' é obrigatório.`};
    if (item.aliqIcms === undefined || item.aliqIcms < 0) return { isValid: false, message: `Alíquota ICMS de '${item.descricao}' é obrigatória.`};
    if (!item.unidadeComercial) return { isValid: false, message: `Unidade comercial de '${item.descricao}' é obrigatória.` };
    if (item.quantidadeComercial <= 0) return { isValid: false, message: `Quantidade de '${item.descricao}' deve ser maior que zero.` };
    if (item.valorUnitarioComercial <= 0) return { isValid: false, message: `Valor unitário de '${item.descricao}' deve ser maior que zero.` };
  }
  if (!data.naturezaOperacao) return { isValid: false, message: 'Natureza da Operação é obrigatória.' };
  if (!data.cobranca?.formaPagamento) return { isValid: false, message: 'Forma de Pagamento é obrigatória.' };
  if ((data.cobranca?.valorPagamento || 0) <= 0) return { isValid: false, message: 'Valor do Pagamento deve ser maior que zero.' };
  return { isValid: true, message: 'Dados válidos.' };
}

async function saveOrUpdateFiscalNote(noteId: string, fiscalNoteData: Partial<FiscalNote>, saleId?: string) {
  if (!db) return;
  if (!noteId || noteId.trim() === '') throw new Error("ID da nota fiscal inválido ou ausente.");
  try {
    const docRef = doc(db, 'fiscalNotes', noteId);
    await setDoc(docRef, { ...fiscalNoteData, lastUpdatedAt: serverTimestamp() }, { merge: true });
    const saleRefToUpdate = saleId || fiscalNoteData.saleId;
    if (saleRefToUpdate && fiscalNoteData.status) {
      const saleDocRef = doc(db, 'sales', saleRefToUpdate);
      const saleSnap = await getDoc(saleDocRef);
      if (saleSnap.exists()) {
        await updateDoc(saleDocRef, { fiscalNoteStatus: fiscalNoteData.status });
      }
    }
  } catch (error) {
    console.error("Erro ao salvar/atualizar fiscalNote e venda:", error);
  }
}

// ----------- EMITIR NF-e -----------
export async function emitNFe(input: EmitNFeInput): Promise<EmitNFeOutput> {
  if (!db) return { success: false, message: "Erro de conexão com o banco de dados." };
  const ref = input.ref;
  const totalValue = input.itens.reduce((sum, item) => sum + item.valorTotalBruto, 0) - (input.itens.reduce((sum, item) => sum + (item.valorDesconto || 0), 0));
  // Validação
  const validationResult = validateNFeData(input);
  if (!validationResult.isValid) {
    const errorUpdate: Partial<FiscalNote> = {
      storeId: input.storeId, saleId: ref, nfeType: 'NFe',
      customerName: input.destinatario?.nomeRazaoSocial, total: totalValue,
      status: 'erro_autorizacao', apiMessage: `Erro de validação: ${validationResult.message}`,
      issueDate: serverTimestamp(),
    };
    await saveOrUpdateFiscalNote(ref, errorUpdate, ref);
    return { success: false, message: validationResult.message };
  }
  // Mapeamento para API FocusNFe
  const apiPayload = {
    natureza_operacao: input.naturezaOperacao,
    finalidade_emissao: parseInt(input.finalidadeEmissao.charAt(0), 10),
    data_emissao: input.dataEmissao,
    cnpj_emitente: input.emitente.cnpj.replace(/\D/g, ''),
    nome_emitente: input.emitente.razaoSocial,
    logradouro_emitente: input.emitente.logradouro,
    numero_emitente: input.emitente.numero,
    bairro_emitente: input.emitente.bairro,
    municipio_emitente: input.emitente.cidade,
    uf_emitente: input.emitente.uf,
    cep_emitente: input.emitente.cep.replace(/\D/g, ''),
    inscricao_estadual_emitente: input.emitente.inscricaoEstadual?.replace(/\D/g, ''),
    nome_destinatario: input.destinatario?.nomeRazaoSocial,
    cpf_destinatario: input.destinatario?.cpfCnpj && input.destinatario.cpfCnpj.length <= 11 ? input.destinatario.cpfCnpj.replace(/\D/g, '') : undefined,
    cnpj_destinatario: input.destinatario?.cpfCnpj && input.destinatario.cpfCnpj.length > 11 ? input.destinatario.cpfCnpj.replace(/\D/g, '') : undefined,
    ...(input.destinatario?.logradouro && { logradouro_destinatario: input.destinatario.logradouro }),
    ...(input.destinatario?.numero && { numero_destinatario: input.destinatario.numero }),
    ...(input.destinatario?.bairro && { bairro_destinatario: input.destinatario.bairro }),
    ...(input.destinatario?.nomeMunicipio && { municipio_destinatario: input.destinatario.nomeMunicipio }),
    ...(input.destinatario?.uf && { uf_destinatario: input.destinatario.uf }),
    ...(input.destinatario?.cep && { cep_destinatario: input.destinatario.cep.replace(/\D/g, '') }),
    items: input.itens.map(item => ({
      numero_item: input.itens.indexOf(item) + 1,
      codigo_produto: item.codigoProduto,
      descricao: item.descricao,
      ncm: item.ncm.replace(/\D/g, ''),
      cfop: parseInt(item.cfop, 10),
      unidade_comercial: item.unidadeComercial,
      quantidade_comercial: item.quantidadeComercial,
      valor_unitario_comercial: item.valorUnitarioComercial,
      valor_bruto: item.valorTotalBruto,
      icms_situacao_tributaria: item.cstIcms || "102",
      icms_aliquota: item.aliqIcms || 0,
      valor_ipi: item.valorIpi || 0,
      pis_situacao_tributaria: "07",
      cofins_situacao_tributaria: "07",
    })),
    modalidade_frete: parseInt(input.transporte?.modalidadeFrete || "9", 10),
  };

  const targetUrl = `https://api.focusnfe.com.br/v2/nfe?ref=${ref}`;
  const proxyUrl = `/api/proxy?url=${encodeURIComponent(targetUrl)}`;

  // Registro inicial
  const initialFiscalNote: Partial<FiscalNote> = {
    storeId: input.storeId,
    saleId: ref,
    nfeType: 'NFe',
    customerName: input.destinatario?.nomeRazaoSocial,
    total: totalValue,
    status: 'processando_autorizacao',
    apiMessage: 'Enviando para a SEFAZ...',
    issueDate: serverTimestamp(),
    requestPayload: JSON.stringify(apiPayload, null, 2),
  };
  await saveOrUpdateFiscalNote(ref, initialFiscalNote, ref);

  try {
    const response = await fetch(proxyUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Token ${input.focusNfeToken}`
      },
      body: JSON.stringify(apiPayload)
    });

    const responseData = await response.json();
    const isAuthorized = response.ok && (responseData.status === 'autorizado' || responseData.status === 'processando_autorizacao');
    const fiscalNoteUpdate: Partial<FiscalNote> = {
      status: responseData.status,
      nfeNumber: responseData.numero,
      series: responseData.serie,
      danfeUrl: responseData.url_danfe,
      xmlUrl: responseData.caminho_xml_nota_fiscal,
      accessKey: responseData.chave_nfe,
      apiMessage: responseData.erros ? responseData.erros.map((e: any) => e.mensagem).join(', ') : (responseData.status_sefaz_mensagem || responseData.status_sefaz),
    };
    await saveOrUpdateFiscalNote(ref, fiscalNoteUpdate, ref);

    if (isAuthorized) {
      const settingsRef = doc(db, 'companySettings', input.storeId!);
      await updateDoc(settingsRef, { numeroInicialNFe: increment(1) });
    }

    if (isAuthorized) {
      return {
        success: true,
        message: `NF-e ${responseData.status}! Chave: ${responseData.chave_nfe}`,
        nfeData: responseData,
      };
    } else {
      const errorMessage = responseData.erros ? responseData.erros.map((e: any) => e.mensagem).join(', ') : 'Erro desconhecido da API.';
      return {
        success: false,
        message: `Falha na emissão: ${errorMessage}`,
        nfeData: responseData,
      };
    }
  } catch (error) {
    const errorMessage = (error instanceof Error) ? error.message : "Ocorreu um erro desconhecido.";
    const errorUpdate: Partial<FiscalNote> = {
      status: 'erro_autorizacao',
      apiMessage: `Erro de rede ou falha na comunicação com a API da Focus NFe. Detalhes: ${errorMessage}`,
    };
    await saveOrUpdateFiscalNote(ref, errorUpdate, ref);
    return { success: false, message: 'Ocorreu um erro de rede ao tentar emitir a NF-e.' };
  }
}

// ----------- EMITIR NFC-e (Cupom Fiscal) -----------
export async function emitNFCe(input: EmitNFCeInput): Promise<EmitNFeOutput> {
  if (!db) return { success: false, message: "Erro de conexão com o banco de dados." };
  const ref = input.ref;
  const totalValue = input.itens.reduce((sum, item) => sum + item.valorTotalBruto, 0);

  if (!input.focusNfeToken || !input.idCSC || !input.tokenCSC) {
    const errorUpdate: Partial<FiscalNote> = {
      storeId: input.storeId, saleId: ref, nfeType: 'NFCe',
      customerName: input.cpfDestinatario ? 'Cliente Identificado' : 'Consumidor Final',
      total: totalValue, status: 'erro_autorizacao',
      apiMessage: 'Configurações fiscais para NFC-e (Token API, ID CSC, Token CSC) não encontradas.',
      issueDate: serverTimestamp(),
    };
    await saveOrUpdateFiscalNote(ref, errorUpdate, ref);
    return { success: false, message: 'Configurações fiscais para NFC-e (Token API, ID CSC, Token CSC) não encontradas.' };
  }

  const apiPayload = {
    natureza_operacao: 'Venda de mercadoria',
    data_emissao: input.dataEmissao,
    cnpj_emitente: input.emitente.cnpj.replace(/\D/g, ''),
    inscricao_estadual_emitente: input.emitente.inscricaoEstadual?.replace(/\D/g, ''),
    cpf_destinatario: input.cpfDestinatario?.replace(/\D/g, ''),
    items: input.itens.map(item => ({
      numero_item: input.itens.indexOf(item) + 1,
      codigo_produto: item.codigoProduto,
      descricao: item.descricao,
      ncm: item.ncm.replace(/\D/g, ''),
      cfop: parseInt(item.cfop, 10),
      unidade_comercial: item.unidadeComercial,
      quantidade_comercial: item.quantidadeComercial,
      valor_unitario_comercial: item.valorUnitarioComercial,
      valor_bruto: item.valorTotalBruto,
      icms_situacao_tributaria: item.cstIcms || "102",
      icms_origem: "0",
    })),
    formas_pagamento: [
      {
        forma_pagamento: input.cobranca.formaPagamento === 'Dinheiro' ? '01' : 
                         input.cobranca.formaPagamento === 'Cartão de Crédito' ? '03' : 
                         input.cobranca.formaPagamento === 'Cartão de Débito' ? '04' : '99',
        valor_pagamento: input.cobranca.valorPagamento,
      },
    ],
    presenca_comprador: "1",
  };

  const targetUrl = `https://api.focusnfe.com.br/v2/nfce?ref=${ref}&token_csc=${input.tokenCSC}&id_csc=${input.idCSC}`;
  const proxyUrl = `/api/proxy?url=${encodeURIComponent(targetUrl)}`;

  const initialFiscalNote: Partial<FiscalNote> = {
    storeId: input.storeId,
    saleId: ref,
    nfeType: 'NFCe',
    customerName: input.cpfDestinatario ? 'Cliente Identificado' : 'Consumidor Final',
    total: totalValue,
    status: 'processando_autorizacao',
    apiMessage: 'Enviando NFC-e para a SEFAZ...',
    issueDate: serverTimestamp(),
    requestPayload: JSON.stringify(apiPayload, null, 2),
  };
  await saveOrUpdateFiscalNote(ref, initialFiscalNote, ref);

  try {
    const response = await fetch(proxyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${input.focusNfeToken}` },
      body: JSON.stringify(apiPayload),
    });

    const responseData = await response.json();
    const isAuthorized = response.ok && (responseData.status === 'autorizado' || responseData.status === 'processando_autorizacao');
    const fiscalNoteUpdate: Partial<FiscalNote> = {
      status: responseData.status,
      nfeNumber: responseData.numero,
      series: responseData.serie,
      danfeUrl: responseData.url_danfe,
      xmlUrl: responseData.caminho_xml_nota_fiscal,
      accessKey: responseData.chave_nfe,
      apiMessage: responseData.erros ? responseData.erros.map((e: any) => e.mensagem).join(', ') : (responseData.status_sefaz_mensagem || responseData.status_sefaz),
    };
    await saveOrUpdateFiscalNote(ref, fiscalNoteUpdate, ref);

    if (isAuthorized) {
      const settingsRef = doc(db, 'companySettings', input.storeId!);
      const settingsSnap = await getDoc(settingsRef);
      if (settingsSnap.exists() && settingsSnap.data().serieNFCe) {
        await updateDoc(settingsRef, { numeroInicialNFCe: increment(1) });
      }
    }

    if (isAuthorized) {
      return {
        success: true,
        message: `NFC-e ${responseData.status}! Chave: ${responseData.chave_nfe}`,
        nfeData: responseData,
      };
    } else {
      const errorMessage = responseData.erros ? responseData.erros.map((e: any) => e.mensagem).join(', ') : 'Erro desconhecido da API.';
      return {
        success: false,
        message: `Falha na emissão da NFC-e: ${errorMessage}`,
        nfeData: responseData,
      };
    }
  } catch (error) {
    const errorMessage = (error instanceof Error) ? error.message : "Ocorreu um erro desconhecido.";
    const errorUpdate: Partial<FiscalNote> = {
      status: 'erro_autorizacao',
      apiMessage: `Erro de rede ou falha na comunicação com a API da Focus NFe. Detalhes: ${errorMessage}`,
    };
    await saveOrUpdateFiscalNote(ref, errorUpdate, ref);
    return { success: false, message: 'Ocorreu um erro de rede ao tentar emitir a NFC-e.' };
  }
}


// ----------- CANCELAR NF-e -----------
export async function cancelNFe(input: CancelNFeInput): Promise<CancelNFeOutput> {
  if (!db) return { success: false, message: "Erro de conexão com o banco de dados." };
  const { nfeKey, justificativa, focusNfeToken, noteId, saleId } = input;
  if (!justificativa || justificativa.trim().length < 15) {
    return { success: false, message: "A justificativa deve ter no mínimo 15 caracteres." };
  }
  if (!focusNfeToken) return { success: false, message: "Token da API não fornecido." };
  if (!nfeKey) return { success: false, message: "Chave da NF-e não fornecida." };

  const targetUrl = `https://api.focusnfe.com.br/v2/nfe/${nfeKey}/cancelar`;
  const proxyUrl = `/api/proxy?url=${encodeURIComponent(targetUrl)}`;
  
  try {
    const response = await fetch(proxyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${focusNfeToken}` },
      body: JSON.stringify({ justificativa: justificativa.trim() })
    });
    const responseData = await response.json();
    const fiscalNoteRef = doc(db, "fiscalNotes", noteId);
    const saleRef = doc(db, "sales", saleId);

    if (response.ok && responseData.status === 'cancelado') {
      const batch = writeBatch(db);
      const saleSnap = await getDoc(saleRef);
      if (saleSnap.exists()) {
          const saleData = saleSnap.data() as Sale;
          for (const item of saleData.items) {
              if(item.productId !== 'SERVICE_ITEM') {
                  const productRef = doc(db, "products", item.productId);
                  batch.update(productRef, { stock: increment(item.quantity) });
              }
          }
           batch.update(saleRef, { fiscalNoteStatus: 'cancelado', status: 'Canceled' });
      }
      batch.update(fiscalNoteRef, {
        status: 'cancelado',
        apiMessage: `Nota cancelada com sucesso. Motivo: ${justificativa.trim()}`,
        lastUpdatedAt: serverTimestamp()
      });
      await batch.commit();
      return { success: true, message: `NF-e ${responseData.status} com sucesso!` };
    } else {
      const errorMessage = responseData.erros ? responseData.erros.map((e: any) => e.mensagem).join(', ') : 'Erro desconhecido da API.';
      await updateDoc(fiscalNoteRef, { apiMessage: `Falha no cancelamento: ${errorMessage}`, lastUpdatedAt: serverTimestamp() });
      return { success: false, message: `Falha no cancelamento: ${errorMessage}` };
    }
  } catch (error) {
    const errorUpdate: Partial<FiscalNote> = {
        apiMessage: 'Erro de rede ou falha na comunicação com a API de cancelamento.',
        lastUpdatedAt: serverTimestamp(),
    };
    await updateDoc(doc(db, "fiscalNotes", noteId), errorUpdate); 
    return { success: false, message: 'Ocorreu um erro de rede ao tentar cancelar a NF-e.' };
  }
}

// ----------- INUTILIZAR NUMERAÇÃO -----------
export async function inutilizarNumeracaoNFe(input: InutilizarNFeInput): Promise<InutilizarNFeOutput> {
  if (!db) return { success: false, message: "Erro de conexão com o banco de dados." };
  const { serie, numero_inicial, numero_final, justificativa, focusNfeToken, storeId } = input;
  if (!justificativa || justificativa.trim().length < 15) return { success: false, message: "Justificativa deve ter no mínimo 15 caracteres." };
  if (!focusNfeToken) return { success: false, message: "Token da API não fornecido." };
  if (!serie || !numero_inicial) return { success: false, message: "Série e número inicial são obrigatórios." };
  if (numero_final && numero_final < numero_inicial) return { success: false, message: "Número final não pode ser menor que o inicial."};

  const targetUrl = `https://api.focusnfe.com.br/v2/nfe/inutilizar`;
  const proxyUrl = `/api/proxy?url=${encodeURIComponent(targetUrl)}`;
  const payload = {
    serie,
    numero_inicial,
    numero_final: numero_final || numero_inicial,
    justificativa: justificativa.trim()
  };

  try {
    const response = await fetch(proxyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Token ${focusNfeToken}` },
      body: JSON.stringify(payload)
    });
    const responseData = await response.json();
    const inutilizacaoLogRef = collection(db, "inutilizacoes");
    const logData: Omit<Inutilizacao, 'id'> = {
      storeId,
      serie,
      numero_inicial,
      numero_final: numero_final || numero_inicial,
      justificativa: justificativa.trim(),
      status: responseData.status,
      apiMessage: responseData.erros ? responseData.erros.map((e: any) => e.mensagem).join(', ') : responseData.status_sefaz_mensagem,
      data: serverTimestamp()
    };
    await addDoc(inutilizacaoLogRef, logData);

    if (response.ok && responseData.status === 'inutilizada') {
      return { success: true, message: `Numeração ${responseData.status} com sucesso!` };
    } else {
      const errorMessage = responseData.erros ? responseData.erros.map((e: any) => e.mensagem).join(', ') : 'Erro desconhecido da API.';
      return { success: false, message: `Falha na inutilização: ${errorMessage}` };
    }
  } catch (error) {
    return { success: false, message: 'Ocorreu um erro de rede ao tentar inutilizar a numeração.' };
  }
}

    