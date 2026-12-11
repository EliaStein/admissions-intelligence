import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { supabaseUrl, supabaseAnonKey } from '@/config/supabase'
import { getAdminClient } from '@/lib/supabase-admin-client'
import { ViralLoopsService } from '@/services/viralLoopsService'
import { ensureUserProfile, namesFromAuthUser } from '@/lib/ensure-user-profile'

export async function POST(request: NextRequest) {
  console.log('🔥 GOOGLE CALLBACK ENDPOINT HIT!');

  try {
    // Get the authorization header
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.error('❌ No valid authorization header');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const accessToken = authHeader.substring(7); // Remove 'Bearer ' prefix
    console.log('🎫 Access token received, length:', accessToken.length);

    // Verify the session with Supabase
    const supabase = createClient(supabaseUrl, supabaseAnonKey);
    const { data: { user }, error: userError } = await supabase.auth.getUser(accessToken);

    if (userError || !user) {
      console.error('❌ Invalid access token or user not found:', userError);
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    console.log('✅ User verified:', user.id);

    // Parse request body
    const body = await request.json();
    const { referralCode, userType } = body;
    console.log('🎯 Referral code from request:', referralCode);

    // Find the profile, or create it (with the free first review) on a first sign-in.
    const ensured = await ensureUserProfile(user, { referralCode, userType });

    if (ensured.status === 'failed') {
      console.error('❌ Could not ensure user profile:', ensured.reason);
      if (ensured.reason === 'account has no email') {
        return NextResponse.json({ error: 'No email found' }, { status: 400 });
      }
      return NextResponse.json({ error: 'Failed to create user profile' }, { status: 500 });
    }

    const isNewUser = ensured.status === 'created';
    const { firstName, lastName } = namesFromAuthUser(user);
    const email = user.email!;
    let shouldClearReferralCode = false;

    if (isNewUser) {
      console.log('✅ User profile created successfully');

      // Register with Viral Loops
      try {
        console.log('🔗 Registering with Viral Loops:', { hasReferralCode: !!referralCode });
        await ViralLoopsService.registerParticipant({
          email,
          firstname: firstName,
          lastname: lastName,
          ...(referralCode && { referralCode })
        });
        console.log('✅ Viral Loops registration successful');
      } catch (viralLoopsError) {
        console.error('❌ Viral Loops registration failed:', viralLoopsError);
        // Don't fail the whole process if Viral Loops fails
      }

      // Cleared even when Viral Loops fails, to prevent retry loops
      if (referralCode) {
        shouldClearReferralCode = true;
      }
    } else {
      console.log('👤 User already exists');

      // If user exists but doesn't have a referral code and one is provided, update it
      if (!ensured.profile.referral_code_used && referralCode) {
        console.log('🔗 Updating existing user with referral code...');

        const supabaseAdmin = await getAdminClient();
        const { error: updateError } = await supabaseAdmin
          .from('users')
          .update({ referral_code_used: referralCode })
          .eq('id', user.id);

        if (updateError) {
          console.error('❌ Failed to update user with referral code:', updateError);
        } else {
          console.log('✅ User updated with referral code');

          // Try to register with Viral Loops with the referral code
          try {
            await ViralLoopsService.registerParticipant({
              email,
              firstname: firstName,
              lastname: lastName,
              referralCode
            });
            console.log('✅ Viral Loops registration with referral code successful');
          } catch (viralLoopsError) {
            console.error('❌ Viral Loops registration with referral code failed:', viralLoopsError);
          }
        }

        shouldClearReferralCode = true;
      } else if (referralCode) {
        // User exists and already has a referral code, or referral code provided but user already processed
        console.log('🔗 User already has referral code or referral code already processed');
        shouldClearReferralCode = true;
      }
    }

    return NextResponse.json({
      success: true,
      shouldClearReferralCode,
      message: isNewUser ? 'User profile created successfully' : 'User profile updated',
      newUser: isNewUser,
      userEmail: user.email
    });

  } catch (error) {
    console.error('💥 Error in Google callback:', error);
    return NextResponse.json({
      error: 'Internal server error',
      shouldClearReferralCode: true // Clear referral code to prevent retry loops
    }, { status: 500 });
  }
}
