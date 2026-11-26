import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

// Tier 1 Quota Defense (Maps JS Auth / OverQuotaMapError)
let quotaListenersAttached = false;
function setupQuotaDefense(): void {
  if (quotaListenersAttached) return;
  quotaListenersAttached = true;

  (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  };

  const origError = console.error;
  console.error = (...args: unknown[]) => {
    origError.apply(console, args);
    const msg = args.map((a) => String(a)).join(' ');
    if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  };

  window.addEventListener('gmp-quota-exceeded', showQuotaBanner);
}

function showQuotaBanner(): void {
  if (document.getElementById('gmp-quota-banner')) return;
  const banner = document.createElement('div');
  banner.id = 'gmp-quota-banner';
  banner.className =
    'bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm';
  banner.style.position = 'sticky';
  banner.style.top = '0';
  banner.style.zIndex = '90';
  banner.style.background = '#fffbeb';
  banner.style.borderBottom = '1px solid #fde68a';
  banner.style.color = '#78350f';
  banner.style.padding = '10px 16px';
  banner.style.fontSize = '0.85rem';
  banner.style.textAlign = 'center';

  const span = document.createElement('span');
  span.append('Google Maps Platform quota reached. If you are the app owner, visit ');

  const link = document.createElement('a');
  link.href =
    'https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'maps developer site';
  link.style.textDecoration = 'underline';
  link.style.fontWeight = '600';
  link.style.color = '#451a03';

  span.append(link, ' for instructions to update your account.');
  banner.append(span);
  document.body.prepend(banner);
}

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '');
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceeded') ||
    msg.includes('OverQuotaMapError')
  );
}

function showMapFallback(container: HTMLElement, message: string): void {
  container.innerHTML = '';
  const box = document.createElement('div');
  box.style.height = '100%';
  box.style.display = 'flex';
  box.style.flexDirection = 'column';
  box.style.alignItems = 'center';
  box.style.justifyContent = 'center';
  box.style.gap = '10px';
  box.style.padding = '20px';
  box.style.textAlign = 'center';
  box.style.background = 'linear-gradient(155deg, #fff6f7, #f9e4e8)';
  box.style.color = '#7d1b34';

  const title = document.createElement('p');
  title.textContent = 'तिरूपती लॉन, रिसोड रोड, वाशिम';
  title.style.fontFamily = 'var(--f-display)';
  title.style.fontSize = '1.2rem';

  const sub = document.createElement('p');
  sub.textContent = message;
  sub.style.fontFamily = 'var(--f-ui)';
  sub.style.fontSize = '0.88rem';
  sub.style.color = '#6e4754';

  const link = document.createElement('a');
  link.href =
    'https://www.google.com/maps/search/?api=1&query=Tirupati+Lawn+Risod+Road+Washim+Maharashtra';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className = 'btn btn-rose';
  link.textContent = 'Google Maps में खोलें';

  box.append(title, sub, link);
  container.append(box);
}

setupQuotaDefense();

async function initVenueMap(): Promise<void> {
  const container = document.getElementById('venueMap');
  if (!container) return;

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    showMapFallback(container, 'मानचित्र देखने के लिए नीचे बटन दबाएँ');
    return;
  }

  try {
    setOptions({
      key: apiKey,
      v: 'weekly',
      language: 'hi',
      region: 'IN',
      mapIds: ['DEMO_MAP_ID'],
    });

    const [{ Map, InfoWindow }, { AdvancedMarkerElement, PinElement }, { Place }] =
      await Promise.all([
        importLibrary('maps'),
        importLibrary('marker'),
        importLibrary('places'),
      ]);

    const findVenue = async (textQuery: string) => {
      const { places } = await Place.searchByText({
        textQuery,
        fields: ['displayName', 'location', 'formattedAddress'],
        region: 'IN',
        maxResultCount: 1,
      });
      return places?.[0] ?? null;
    };

    let place = await findVenue('Tirupati Lawn, Risod Road, Washim, Maharashtra');
    if (!place?.location) {
      place = await findVenue('Risod Road, Washim, Maharashtra');
    }

    if (!place?.location) {
      showMapFallback(container, 'स्थान लोड नहीं हो सका — कृपया सीधे Google Maps खोलें');
      return;
    }

    const venueLocation = place.location;
    const map = new Map(container, {
      center: venueLocation,
      zoom: 16,
      mapId: 'DEMO_MAP_ID',
      gestureHandling: 'cooperative',
      mapTypeControl: true,
      streetViewControl: false,
      fullscreenControl: true,
      internalUsageAttributionIds: ['gmp_mcp_codeassist_v1_aistudio'],
    });

    const pin = new PinElement({
      background: '#a8324e',
      borderColor: '#7d1b34',
      glyphColor: '#fff9fa',
      glyphText: '♥',
      scale: 1.15,
    });

    const marker = new AdvancedMarkerElement({
      map,
      position: venueLocation,
      title: place.displayName || 'तिरूपती लॉन, वाशिम',
    });
    marker.append(pin);

    const infoCard = document.createElement('div');
    infoCard.style.fontFamily = "'Mukta', sans-serif";
    infoCard.style.padding = '4px 2px';
    infoCard.style.maxWidth = '240px';
    infoCard.style.color = '#3a1521';

    const heading = document.createElement('div');
    heading.textContent = place.displayName || 'तिरूपती लॉन';
    heading.style.fontWeight = '700';
    heading.style.fontSize = '0.98rem';
    heading.style.color = '#7d1b34';

    const address = document.createElement('div');
    address.textContent = place.formattedAddress || 'रिसोड रोड, वाशिम, महाराष्ट्र';
    address.style.fontSize = '0.82rem';
    address.style.color = '#6e4754';
    address.style.margin = '4px 0 8px';

    const dirLink = document.createElement('a');
    dirLink.href =
      'https://www.google.com/maps/dir/?api=1&destination=Tirupati+Lawn+Risod+Road+Washim+Maharashtra';
    dirLink.target = '_blank';
    dirLink.rel = 'noopener noreferrer';
    dirLink.textContent = 'रास्ता बताएँ ↗';
    dirLink.style.fontSize = '0.84rem';
    dirLink.style.fontWeight = '700';
    dirLink.style.color = '#a8324e';
    dirLink.style.textDecoration = 'none';

    infoCard.append(heading, address, dirLink);

    const infoWindow = new InfoWindow({
      content: infoCard,
    });

    marker.addListener('click', () => {
      infoWindow.open({ map, anchor: marker });
    });

    // Open venue info popup automatically so guests immediately see the wedding venue pin details
    infoWindow.open({ map, anchor: marker });
  } catch (err) {
    if (isQuotaError(err)) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    showMapFallback(container, 'नक्शा लोड करने में समस्या आई — सीधे Google Maps में खोलें');
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    void initVenueMap();
  });
} else {
  void initVenueMap();
}
