import { basePath, translatedRoutes } from '../../i18n/routes.ts';

const knownPaths = new Set<string>([...Object.values(translatedRoutes), '/landing/couples']);

export function publicMarketingPath(path: string) {
  return path.startsWith('/') && !path.startsWith('//') && knownPaths.has(basePath(path));
}
