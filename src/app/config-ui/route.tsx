import { promises as fs } from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';

function notFound() {
  return new NextResponse('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
}

/**
 * Serves the config-ui index.html in local development. The configuration UI is a local tool (`npm run config`); a
 * production build answers 404, as does a build that does not ship the page.
 */
export async function GET() {
  if (process.env.NODE_ENV === 'production') return notFound();
  try {
    const htmlPath = path.join(process.cwd(), 'scripts', 'config-ui', 'index.html');
    const htmlContent = await fs.readFile(htmlPath, 'utf-8');

    return new NextResponse(htmlContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/html',
        // Add cache control to ensure fresh loading
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return notFound();
    console.error('[Config UI] Error serving config-ui:', error);
    return new NextResponse('Error loading configuration UI.', {
      status: 500,
      headers: {
        'Content-Type': 'text/plain',
      },
    });
  }
}
