// Public Supabase settings for the hosted Corelink. Both values are meant to
// be public: the publishable key only allows what Row Level Security allows.
// vapidPublicKey is the public half of the push key pair (NEXT-06c); empty turns push off.
// Never put the secret key, the VAPID private key or the database password here.
// Self-hosting? Replace these with your own project's URL and publishable key.
window.CorelinkConfig = Object.freeze({
  supabaseUrl: "https://uxtljbnljoelsvhusivo.supabase.co",
  supabaseKey: "sb_publishable_XXM43sSic0f-tE75aVJ8GA_vxULHGiV",
  vapidPublicKey: "BFWmtgJu_8s5nOaY8lwLMJUFFgyiEUNu9LXeqguoeroUlSwNFSPS_k02gGBK-7HpGaGW4qkCZ44sM6wEFNtEfI8"
});
