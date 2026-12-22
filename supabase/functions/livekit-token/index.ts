// Supabase Edge Function: Secure LiveKit Token Generation
// Deploy with: supabase functions deploy livekit-token
// Secrets required (server-side only): LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { AccessToken } from 'https://esm.sh/livekit-server-sdk@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const livekitUrl = Deno.env.get('LIVEKIT_URL');
    const apiKey = Deno.env.get('LIVEKIT_API_KEY');
    const apiSecret = Deno.env.get('LIVEKIT_API_SECRET');

    if (!livekitUrl || !apiKey || !apiSecret) {
      return new Response(
        JSON.stringify({
          configured: false,
          message: 'LiveKit credentials belum dikonfigurasi di Supabase Edge Function secrets.',
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { roomId, roomCode, listenOnly } = await req.json();

    const { data: canAccess, error: accessError } = await supabase.rpc(
      'validate_private_room_access',
      { p_room_id: roomId, p_room_code: roomCode ?? '' }
    );

    if (accessError || !canAccess) {
      return new Response(JSON.stringify({ error: 'Akses room ditolak atau kode room salah.' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const token = new AccessToken(apiKey, apiSecret, {
      identity: user.id,
      name: user.user_metadata?.display_name ?? user.email ?? 'TEMU User',
      ttl: '2h',
    });

    token.addGrant({
      room: `temu-${roomId}`,
      roomJoin: true,
      canPublish: !listenOnly,
      canSubscribe: true,
      canPublishData: true,
    });

    const jwt = await token.toJwt();

    return new Response(
      JSON.stringify({
        configured: true,
        url: livekitUrl,
        token: jwt,
        roomName: `temu-${roomId}`,
        identity: user.id,
        message: 'LiveKit token berhasil dibuat.',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
