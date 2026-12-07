const PRODUCTION_API = 'https://api.fishman.app.br';

/**
 * O app está falando com outro backend que não o de produção (api-dev, ou o
 * servidor local no desenvolvimento). Mostra a faixa "DEV" no logo para não
 * confundir com os alimentadores reais.
 */
export const IS_DEV_ENVIRONMENT =
  (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').replace(/\/+$/, '') !== PRODUCTION_API;
