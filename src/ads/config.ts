export const adSettings = {
  enabled: false,
  client: '',
  slots: { results: '', recipe: '' },
  // Supply the applicable consent decision from the CMP before enabling ads.
  canRequest: (): boolean => false,
}
