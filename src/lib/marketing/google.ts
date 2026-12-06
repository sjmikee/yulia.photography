import { GoogleAuth } from 'google-auth-library';
import { configured, MarketingError } from './env.ts';
export const scopes = {
  ga: 'https://www.googleapis.com/auth/analytics.readonly',
  search: 'https://www.googleapis.com/auth/webmasters.readonly',
};
type Credentials = { client_email: string; private_key: string };
export function credentials(): Credentials {
  try {
    const config = JSON.parse(configured('MARKETING_GOOGLE_SERVICE_ACCOUNT') || '{}') as Credentials;
    if (!config.client_email || !config.private_key) throw new Error();
    return { client_email: config.client_email, private_key: config.private_key };
  } catch {
    throw new MarketingError('configuration', 'יש להגדיר את פרטי חשבון השירות בצד השרת.');
  }
}
export function gaProperty() {
  const id = configured('MARKETING_GA4_PROPERTY_ID');
  if (!id || !/^\d{4,15}$/.test(id)) throw new MarketingError('configuration', 'יש להגדיר מזהה נכס GA4 מספרי.');
  return 'properties/' + id;
}
export function searchProperty() {
  const property = configured('MARKETING_SEARCH_CONSOLE_PROPERTY');
  if (!property) throw new MarketingError('configuration', 'יש להגדיר את מזהה הנכס המדויק מ-Search Console.');
  try {
    const url = new URL(property.startsWith('sc-domain:') ? 'https://' + property.slice(10) : property);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
      throw new Error();
  } catch {
    throw new MarketingError('configuration', 'מזהה הנכס של Search Console אינו תקין.');
  }
  return property;
}
let searchClient: ReturnType<GoogleAuth['getClient']> | undefined;
export async function searchAuth() {
  searchClient ??= new GoogleAuth({ credentials: credentials(), scopes: [scopes.search] }).getClient();
  try {
    return await searchClient;
  } catch (e) {
    searchClient = undefined;
    throw e;
  }
}
