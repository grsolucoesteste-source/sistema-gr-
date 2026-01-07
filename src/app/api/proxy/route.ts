import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ALLOWED_HOSTS = [
  'firebasestorage.googleapis.com',
  'api.focusnfe.com.br',
  'grsolucoesdistribuidor.com.br',
];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const fileUrl = searchParams.get('url');

  if (!fileUrl) {
    return new NextResponse('Missing URL parameter', { status: 400 });
  }

  try {
    const url = new URL(fileUrl);
    if (!ALLOWED_HOSTS.includes(url.hostname)) {
      return new NextResponse('Invalid or disallowed URL provided', { status: 400 });
    }
  } catch (e) {
    return new NextResponse('Invalid URL format', { status: 400 });
  }


  try {
    const response = await fetch(fileUrl, {
        headers: {
            // Forward any necessary headers, or keep it simple if none are needed
        }
    });

    if (!response.ok) {
      // Forward the error from the storage fetch
      const errorText = await response.text();
      return new NextResponse(errorText || `Failed to fetch from external URL: ${response.statusText}`, { status: response.status });
    }

    const data = await response.text();
    
    // Create a new response with the fetched data and appropriate headers
    const proxyResponse = new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': response.headers.get('Content-Type') || 'application/xml',
      },
    });

    return proxyResponse;

  } catch (error) {
    console.error('Proxy fetch error:', error);
    return new NextResponse('Error fetching the file through the proxy.', { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const targetUrl = searchParams.get('url');

  if (!targetUrl) {
    return new NextResponse('Missing URL parameter', { status: 400 });
  }

  try {
    const url = new URL(targetUrl);
    if (!ALLOWED_HOSTS.includes(url.hostname)) {
      return new NextResponse('Invalid or disallowed URL provided for POST', { status: 400 });
    }
  } catch (e) {
    return new NextResponse('Invalid URL format', { status: 400 });
  }
  
  try {
    const body = await request.json();
    const headers = {
      'Content-Type': 'application/json',
      'Authorization': request.headers.get('Authorization') || '',
    };
    
    const apiResponse = await fetch(targetUrl, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(body),
    });

    if (!apiResponse.ok) {
        const errorText = await apiResponse.text();
        // Return the error text from the external API to the client
        return new NextResponse(errorText || `External API Error: ${apiResponse.statusText}`, { status: apiResponse.status });
    }

    const responseData = await apiResponse.json();
    return NextResponse.json(responseData, { status: apiResponse.status });

  } catch (error) {
    console.error('Proxy POST error:', error);
    return new NextResponse('Error forwarding POST request through the proxy.', { status: 500 });
  }
}
