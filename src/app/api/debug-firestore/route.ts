
import { NextResponse } from 'next/server';
import { db } from '@/lib/firebase'; // Usando o client-side SDK que é inicializado no servidor
import { collection, getDocs, limit, query } from 'firebase/firestore';

export async function GET() {
  try {
    // Usando a instância 'db' do client-side SDK que é inicializada no servidor.
    // Isso é adequado para Server Components/Route Handlers no App Router.
    const storesCollectionRef = collection(db, 'stores');
    const q = query(storesCollectionRef, limit(1));
    const snap = await getDocs(q);
    
    // Tenta ler a variável de ambiente injetada pelo App Hosting
    const cfg = process.env.FIREBASE_CONFIG || 'Variável FIREBASE_CONFIG não encontrada.';
    
    let parsedConfig = {};
    try {
      if (typeof cfg === 'string' && cfg.startsWith('{')) {
        parsedConfig = JSON.parse(cfg);
      } else {
        parsedConfig = { raw: cfg };
      }
    } catch (e) {
        parsedConfig = { error: 'Falha ao parsear FIREBASE_CONFIG', raw: cfg };
    }

    return NextResponse.json({
      message: "Debug endpoint para verificar acesso ao Firestore e configuração.",
      FIREBASE_CONFIG: parsedConfig,
      storesSampleCount: snap.size,
      checkTime: new Date().toISOString(),
    }, { headers: { 'Cache-Control': 'no-store' } });

  } catch (e: any) {
    console.error('[DEBUG-FIRESTORE-ERROR]', e);
    return NextResponse.json({ 
        error: "Erro ao acessar o Firestore.",
        message: e?.message || String(e),
        stack: e?.stack,
        checkTime: new Date().toISOString(),
    }, { status: 500, headers: { 'Cache-Control': 'no-store' } });
  }
}
