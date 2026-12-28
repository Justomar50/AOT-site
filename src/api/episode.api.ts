import type { Episode } from "../types/episode.types";

const DATA_URL = `${import.meta.env.BASE_URL}data/episodes.json`;

let episodesCache: Episode[] | null = null;

export async function fetchEpisodes(): Promise<Episode[]> {
  if (episodesCache) return episodesCache;
  const res = await fetch(DATA_URL);
  if (!res.ok) {
    throw new Error(`Could not load episodes (${res.status}). Please try again.`);
  }
  const episodes: Episode[] = await res.json();
  const seen = new Set<number>();
  const unique = episodes.filter((ep) => {
    if (seen.has(ep.id)) return false;
    seen.add(ep.id);
    return true;
  });
  episodesCache = unique;
  return unique;
}
