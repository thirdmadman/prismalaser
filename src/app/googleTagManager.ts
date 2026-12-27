/**
 * Manual Google Tag Manager snippet — parity with the old `@next/third-parties`
 * `<GoogleTagManager>` that RootLayout.tsx rendered.
 *
 * Gated exactly like before: skipped in dev builds and when no GTM id is
 * configured. `VITE_GTM_ID` is build-time inlined by Vite (the equivalent of
 * the old `NEXT_PUBLIC_GTM_ID`), so production builds bake the id in; set it
 * in `.env` as `VITE_GTM_ID=GTM-XXXX`.
 */
const GTM_SCRIPT_ID = 'google-tag-manager';

export const installGoogleTagManager = (): void => {
  // vite/client types VITE_* vars through an `any` index signature — pin the honest type.
  const gtmId = import.meta.env.VITE_GTM_ID as string | undefined;

  if (import.meta.env.DEV || !gtmId) {
    return;
  }

  if (document.getElementById(GTM_SCRIPT_ID)) {
    return;
  }

  const script = document.createElement('script');
  script.id = GTM_SCRIPT_ID;
  script.innerHTML = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${gtmId}');`;
  document.head.appendChild(script);

  const iframe = document.createElement('iframe');
  iframe.src = `https://www.googletagmanager.com/ns.html?id=${gtmId}`;
  iframe.height = '0';
  iframe.width = '0';
  iframe.style.display = 'none';
  iframe.style.visibility = 'hidden';

  const noscript = document.createElement('noscript');
  noscript.appendChild(iframe);
  document.body.insertBefore(noscript, document.body.firstChild);
};
