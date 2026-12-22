import { Award, Heart } from 'lucide-react';

export default function SupporterCard({ supporter, onMessage }) {
  const { status, price, busy, buy, refresh } = supporter;

  if (status === 'owned') {
    return (
      <div className="rounded-2xl bg-[#FFD028]/12 border border-[#FFD028]/40 p-4 flex items-center gap-3">
        <Award className="w-6 h-6 text-[#FFD028] shrink-0" />
        <div>
          <p className="text-sm font-black text-white">ZENTRA Supporter</p>
          <p className="text-xs text-white/65">Thank you for supporting the app.</p>
        </div>
      </div>
    );
  }

  const canBuy = status === 'none' && price && !busy;

  let label = 'Not available yet';
  if (busy) label = 'Waiting for Google Play…';
  else if (status === 'loading') label = 'Checking Google Play…';
  else if (status === 'pending') label = 'Payment pending';
  else if (status === 'offline') label = 'Try again';
  else if (price) label = `Support for ${price}`;

  return (
    <div className="rounded-2xl bg-white/[0.045] border border-white/12 p-4 space-y-3">
      <div className="flex items-center gap-3">
        <Heart className="w-5 h-5 text-[#FF7A00] shrink-0" />
        <div>
          <p className="text-sm font-black text-white">Support ZENTRA</p>
          <p className="text-xs text-white/65">
            One-time payment. Adds a Supporter badge to your app.
          </p>
        </div>
      </div>
      <button
        type="button"
        disabled={!canBuy && (status !== 'offline' || busy)}
        onClick={async () => {
          if (status === 'offline') {
            if ((await refresh()) === 'offline') onMessage('Could not reach Google Play');
            return;
          }
          onMessage(await buy());
        }}
        className="w-full py-3 rounded-xl zentra-grad text-sm font-black text-[#1A0804] zentra-tap cursor-pointer disabled:opacity-50 disabled:cursor-default"
      >
        {label}
      </button>
      <p className="text-[11px] text-white/50">
        {status === 'pending'
          ? 'Your badge appears once Google Play confirms the payment.'
          : status === 'none' && !price
            ? 'Payments work only in the version installed from Google Play.'
            : 'Google Play handles the payment. ZENTRA never sees your card or wallet details.'}
      </p>
    </div>
  );
}
