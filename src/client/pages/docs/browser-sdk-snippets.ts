/** The snippets of the browser SDK page, for the origin the app is served from. */
export function browserSdkSnippets(origin: string) {
  return {
    install: `<script src="${origin}/sdk/browser.js"></script>
<script>
  Tracklime.init({
    apiKey: 'obs_...',            // a key of the project with the ingest permission
    serviceName: 'shop-web',
    serviceVersion: '1.4.0',      // the release: picks the source maps and marks the deployment
    environment: 'production',
    propagateTraceTo: ['https://api.shop.com'], // other origins whose requests continue the trace
    recordSessions: true,         // optional: replay what the end user saw
    sessionSampleRate: 0.2,
  });
</script>`,
    identify: `// After sign in: the support team finds the end user by this id or email.
Tracklime.setUser({ id: user.id, email: user.email });

// On sign out:
Tracklime.setUser(null);`,
    capture: `try {
  await pay(cart);
} catch (error) {
  Tracklime.captureException(error, { 'cart.items': cart.items.length });
}

Tracklime.log('warn', 'Coupon rejected', { 'coupon.code': code });`,
    privacy: `<!-- Inputs are always masked. Hide more from the recording: -->
<div class="tracklime-block">Not recorded at all</div>
<span class="tracklime-mask">Recorded as ****</span>`,
    sourceMaps: `# In CI, after the build, for each .map of the release:
for map in dist/assets/*.js.map; do
  file="/assets/$(basename "$map" .map)"
  jq -n --arg release "$VERSION" --arg fileUrl "$file" --rawfile sourceMap "$map" \\
    '{release: $release, fileUrl: $fileUrl, sourceMap: $sourceMap}' |
  curl -X POST ${origin}/v1/sourcemaps \\
    -H "x-api-key: $TRACKLIME_API_KEY" -H "content-type: application/json" --data-binary @-
done`,
  };
}
