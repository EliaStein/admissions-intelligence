import { NextRequest, NextResponse } from 'next/server';
import { AdminGuard } from '../../../../../lib/admin-guard';
import { adminUserUpdateSchema } from '../../../../../lib/validators';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guardResult = await AdminGuard.validate(request);
    if (!guardResult.success) {
      return guardResult.response;
    }

    const { supaAdmin } = guardResult;

    // Await params before accessing properties
    const { id: userId } = await params;

    // Get user information
    const { data: userData, error: userError } = await supaAdmin
      .from('users')
      .select(`
        id,
        email,
        first_name,
        last_name,
        role,
        credits,
        is_active,
        created_at
      `)
      .eq('id', userId)
      .single();

    if (userError) {
      console.error('Error fetching user:', userError);
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    // Get user's essays
    const { data: essaysData, error: essaysError } = await supaAdmin
      .from('essays')
      .select(`
        id,
        selected_prompt,
        personal_statement,
        student_college,
        essay_content,
        essay_feedback,
        created_at
      `)
      .eq('student_email', userData.email)
      .order('created_at', { ascending: false });

    if (essaysError) {
      console.error('Error fetching user essays:', essaysError);
      // Don't fail the request, just return empty essays
    }

    return NextResponse.json({
      user: userData,
      essays: essaysData || []
    });

  } catch (error) {
    console.error('Error in admin user GET API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guardResult = await AdminGuard.validate(request);
    if (!guardResult.success) {
      return guardResult.response;
    }

    const { supaAdmin } = guardResult;

    // Await params before accessing properties
    const { id: userId } = await params;
    const body = await request.json();

    // Validate the update data: only known fields, well-typed values
    // (non-negative integer credits, a known role, etc.).
    const parsed = adminUserUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid update data', details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const filteredData = parsed.data;

    if (Object.keys(filteredData).length === 0) {
      return NextResponse.json(
        { error: 'No valid fields to update' },
        { status: 400 }
      );
    }

    // Update the user
    const { data: updatedUser, error: updateError } = await supaAdmin
      .from('users')
      .update(filteredData)
      .eq('id', userId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating user:', updateError);
      return NextResponse.json(
        { error: 'Failed to update user' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      user: updatedUser
    });

  } catch (error) {
    console.error('Error in admin user PUT API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guardResult = await AdminGuard.validate(request);
    if (!guardResult.success) {
      return guardResult.response;
    }

    const { supaAdmin, user } = guardResult;

    // Await params before accessing properties
    const { id: userId } = await params;

    // Prevent admin from deleting themselves
    if (userId === user.id) {
      return NextResponse.json(
        { error: 'Cannot delete your own account' },
        { status: 400 }
      );
    }

    // An admin's login is referenced by the admins table, so it cannot be
    // removed here; say so before anything is deleted.
    const { data: adminRow, error: adminLookupError } = await supaAdmin
      .from('admins')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();

    if (adminLookupError) {
      console.error('Error checking admin status before delete:', adminLookupError);
      return NextResponse.json(
        { error: 'Failed to delete user' },
        { status: 500 }
      );
    }
    if (adminRow) {
      return NextResponse.json(
        { error: 'This account is an admin. Remove its admin access before deleting it.' },
        { status: 400 }
      );
    }

    // Remove the login first. Deleting only the profile row leaves an account
    // that can still sign in, and a signed-in account with no profile is given
    // a fresh one (with a free review) by ensureUserProfile, which would
    // quietly undo the delete. If this step fails, nothing has changed yet.
    const { error: authDeleteError } = await supaAdmin.auth.admin.deleteUser(userId);

    if (authDeleteError && authDeleteError.status !== 404) {
      console.error('Error deleting login:', authDeleteError);
      return NextResponse.json(
        { error: 'Failed to delete user' },
        { status: 500 }
      );
    }

    // Delete the profile (credit history goes with it via its foreign key)
    const { error: deleteError } = await supaAdmin
      .from('users')
      .delete()
      .eq('id', userId);

    if (deleteError) {
      console.error('Error deleting user profile after login removal:', deleteError);
      return NextResponse.json(
        { error: 'The login was removed, but the profile could not be deleted. Try again.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'User deleted successfully'
    });

  } catch (error) {
    console.error('Error in admin user DELETE API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
