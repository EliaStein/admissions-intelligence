import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '../../../../lib/supabase-admin-client';
import { ensureUserProfile } from '../../../../lib/ensure-user-profile';

export async function GET(request: NextRequest) {
  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json(
        { error: 'Authorization header required' },
        { status: 401 }
      );
    }

    const token = authHeader.replace('Bearer ', '');
    const supabase = await getAdminClient();

    // Verify the token with Supabase
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Invalid authentication token' },
        { status: 401 }
      );
    }

    // Get user's credit balance. maybeSingle, because a signed-in account can
    // be missing its row (see ensureUserProfile); that case is repaired below
    // rather than reported as an error, which used to show the paywall.
    const readBalance = () =>
      supabase
        .from('users')
        .select('credits')
        .eq('id', user.id)
        .maybeSingle();

    let { data, error } = await readBalance();

    if (!error && !data) {
      const ensured = await ensureUserProfile(user);
      if (ensured.status === 'failed') {
        console.error('Credit balance: no profile and could not create one:', ensured.reason);
        return NextResponse.json(
          { error: 'Failed to fetch credit balance' },
          { status: 500 }
        );
      }
      ({ data, error } = await readBalance());
    }

    if (error) {
      console.error('Error fetching credit balance:', error);
      return NextResponse.json(
        { error: 'Failed to fetch credit balance' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      credits: data?.credits || 0,
      userId: user.id
    });

  } catch (error) {
    console.error('Error in credits balance API:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: 'Failed to fetch credit balance',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
