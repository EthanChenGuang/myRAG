import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isMultiTenant } from '@/lib/deployment-mode';
import { parseWorkspaceParam } from '@/lib/folder-workspace';
import type { Folder } from '@/types/folder';

// GET /api/folders - Get all folders for the authenticated user
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Check if user is authenticated
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let query = supabase
      .from('folders')
      .select('*')
      .eq('user_id', user.id);

    // Multi-tenant: the folders of the requested workspace only (organization_id, absent or 'null' = personal)
    if (isMultiTenant()) {
      const workspace = parseWorkspaceParam(request.nextUrl.searchParams.get('organization_id'));
      if (!workspace.ok) {
        return NextResponse.json({ error: 'Invalid organization_id' }, { status: 400 });
      }
      query = workspace.organizationId === null
        ? query.is('organization_id', null)
        : query.eq('organization_id', workspace.organizationId);
    }

    const { data: folders, error } = await query.order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching folders:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ folders: folders || [] });
  } catch (error: any) {
    console.error('Error in GET /api/folders:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}

// POST /api/folders - Create a new folder
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Check if user is authenticated
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse request body
    const body = await request.json();
    const { name, color = '#6366f1', pinned = false, organization_id } = body;

    if (!name || name.trim().length === 0) {
      return NextResponse.json({ error: 'Folder name is required' }, { status: 400 });
    }

    // Multi-tenant: the folder belongs to the workspace it is created in (RLS checks membership)
    let workspaceColumn: { organization_id: string | null } | Record<string, never> = {};
    if (isMultiTenant()) {
      const workspace = parseWorkspaceParam(organization_id);
      if (!workspace.ok) {
        return NextResponse.json({ error: 'Invalid organization_id' }, { status: 400 });
      }
      workspaceColumn = { organization_id: workspace.organizationId };
    }

    // Create folder
    const { data: folder, error } = await supabase
      .from('folders')
      .insert([{
        name: name.trim(),
        color,
        pinned,
        user_id: user.id,
        ...workspaceColumn,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }])
      .select()
      .single();

    if (error) {
      console.error('Error creating folder:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ folder });
  } catch (error: any) {
    console.error('Error in POST /api/folders:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}