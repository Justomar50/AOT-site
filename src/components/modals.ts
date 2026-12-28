import { extractRefId, loadArchiveIndex } from "../api/archive";
import type { Character } from "../types/character.types";
import type { Episode } from "../types/episode.types";
import type { Titan } from "../types/titan.types";
import { characterImageSource } from "./character-card";
import {
  openDetailModal,
  type DetailField,
  type DetailGroup,
  type DetailStat,
  type DetailTag,
} from "./detail-modal";
import { formatValue } from "./image";

export interface ModalNavOptions {
  trigger?: HTMLElement | null;
  pushHistory?: boolean;
}

let openSeq = 0;

function firstGroupName(character: Character): string {
  const first = character.groups?.[0];
  return first ? formatValue(first.name) : "";
}

function getSeasonLabel(episode: Episode): string {
  const match = episode.episode.match(/^S0?(\d+)/i);
  return match ? `Season ${Number(match[1])}` : "Specials";
}

function compactStats(items: Array<{ label: string; value: string }>): DetailStat[] {
  return items.filter((item) => item.value.trim().length > 0);
}

export async function openCharacterDetail(
  character: Character,
  nav?: ModalNavOptions,
): Promise<void> {
  const seq = ++openSeq;
  const index = await loadArchiveIndex().catch(() => null);
  if (seq !== openSeq) return;

  const subtitle =
    firstGroupName(character) ||
    formatValue(character.occupation) ||
    formatValue(character.residence) ||
    "";

  const episodeCount = character.episodes?.length ?? 0;
  const sidebarStats = compactStats([
    { label: "Species", value: formatValue(character.species) },
    { label: "Gender", value: formatValue(character.gender) },
    { label: "Age", value: formatValue(character.age) },
    { label: "Height", value: formatValue(character.height) },
    {
      label: "Appearances",
      value:
        episodeCount > 0
          ? `${episodeCount} ${episodeCount === 1 ? "episode" : "episodes"}`
          : "",
    },
  ]);

  const titanTags: DetailTag[] = (index?.titansByCharacterId.get(character.id) ?? []).map(
    (titan) => ({
      label: titan.name,
      variant: "crimson",
      onClick: () => {
        void openTitanDetail(titan, { pushHistory: true });
      },
    }),
  );

  const firstEpId = extractRefId(character.episodes?.[0], "episodes");
  const firstEpisode = firstEpId != null ? index?.episodeById.get(firstEpId) : undefined;
  const firstAppearanceTags: DetailTag[] = firstEpisode
    ? [
        {
          label: `${firstEpisode.episode} · ${firstEpisode.name}`,
          variant: "gold",
          onClick: () => {
            void openEpisodeDetail(firstEpisode, { pushHistory: true });
          },
        },
      ]
    : [];

  const relativeGroups: DetailGroup[] = [];
  for (const rel of character.relatives ?? []) {
    const seenLabels = new Set<string>();
    const tags: DetailTag[] = [];

    for (const member of rel.members ?? []) {
      const charId = extractRefId(member, "characters");
      if (charId != null) {
        if (charId === character.id) continue;
        const relChar = index?.characterById.get(charId);
        if (relChar) {
          const key = relChar.name.toLowerCase();
          if (seenLabels.has(key)) continue;
          seenLabels.add(key);
          tags.push({
            label: relChar.name,
            variant: "gold",
            onClick: () => {
              void openCharacterDetail(relChar, { pushHistory: true });
            },
          });
          continue;
        }
      }

      const plain = formatValue(member);
      if (!plain) continue;
      const key = plain.toLowerCase();
      if (seenLabels.has(key)) continue;
      seenLabels.add(key);
      tags.push({ label: plain, variant: "muted" });
    }

    if (tags.length > 0) {
      relativeGroups.push({
        heading: rel.family?.trim() || undefined,
        tags,
      });
    }
  }

  const fields: DetailField[] = [
    { label: "Regiment", value: character.groups },
    { label: "Birthplace", value: character.birthplace },
    { label: "Residence", value: character.residence },
    { label: "Occupation", value: character.occupation },
    { label: "Allegiance", value: character.allegiance },
    {
      label: titanTags.length === 1 ? "Titan Form" : "Titan Forms",
      tags: titanTags,
      fullWidth: true,
    },
    {
      label: "First Appearance",
      tags: firstAppearanceTags,
      fullWidth: true,
    },
    { label: "Alias", value: character.alias, fullWidth: true },
    { label: "Roles", value: character.roles, fullWidth: true },
    { label: "Abilities", value: character.abilities, fullWidth: true },
    {
      label: "Relatives",
      groups: relativeGroups,
      fullWidth: true,
    },
  ];

  openDetailModal(
    {
      title: character.name,
      subtitle,
      imageSrc: characterImageSource(character),
      imageAlt: `Portrait of ${character.name}`,
      mediaAspect: "square",
      sidebarStats,
      fields,
      trigger: nav?.trigger ?? null,
    },
    { pushHistory: nav?.pushHistory },
  );
}

function findCharacterByName(characters: Character[], name: string): Character | undefined {
  const lower = name.trim().toLowerCase();
  if (!lower) return undefined;
  return (
    characters.find((c) => c.name.toLowerCase() === lower) ??
    characters.find((c) => c.name.toLowerCase().includes(lower))
  );
}

export async function openTitanDetail(
  titan: Titan,
  nav?: ModalNavOptions,
): Promise<void> {
  const seq = ++openSeq;
  const index = await loadArchiveIndex().catch(() => null);
  if (seq !== openSeq) return;

  const allegiance = formatValue(titan.allegiance) || "Nine Titans";
  const height = formatValue(titan.height);

  const currentTags: DetailTag[] = [];
  const seenInheritorIds = new Set<number>();

  const pushInheritorByIdOrName = (
    target: DetailTag[],
    id: number | null | undefined,
    fallbackValue: unknown,
  ) => {
    const resolved =
      (id != null ? index?.characterById.get(id) : undefined) ??
      (index ? findCharacterByName(index.characters, formatValue(fallbackValue)) : undefined);

    if (resolved) {
      if (seenInheritorIds.has(resolved.id)) return;
      seenInheritorIds.add(resolved.id);
      target.push({
        label: resolved.name,
        variant: "gold",
        onClick: () => {
          void openCharacterDetail(resolved, { pushHistory: true });
        },
      });
      return;
    }

    const text = formatValue(fallbackValue);
    if (text && !target.some((tag) => tag.label.toLowerCase() === text.toLowerCase())) {
      target.push({ label: text, variant: "muted" });
    }
  };

  if (titan.current_inheritor_id != null || titan.current_inheritor) {
    pushInheritorByIdOrName(currentTags, titan.current_inheritor_id, titan.current_inheritor);
  }

  const formerTags: DetailTag[] = [];
  const formerIds = titan.former_inheritor_ids ?? [];
  const formerValues = Array.isArray(titan.former_inheritors) ? titan.former_inheritors : [];
  const formerLen = Math.max(formerIds.length, formerValues.length);
  for (let i = 0; i < formerLen; i++) {
    pushInheritorByIdOrName(formerTags, formerIds[i], formerValues[i]);
  }

  const totalInheritors = currentTags.length + formerTags.length;
  const sidebarStats = compactStats([
    { label: "Height", value: height },
    { label: "Allegiance", value: formatValue(titan.allegiance) },
    {
      label: "Known Inheritors",
      value: totalInheritors > 0 ? String(totalInheritors) : "",
    },
  ]);

  const fields: DetailField[] = [
    {
      label: "Current Inheritor",
      tags: currentTags,
      fullWidth: currentTags.length > 1,
    },
    {
      label: "Former Inheritors",
      tags: formerTags,
      fullWidth: true,
    },
    { label: "Abilities", value: titan.abilities, fullWidth: true },
    { label: "Description", value: titan.description, fullWidth: true },
  ];

  openDetailModal(
    {
      title: titan.name,
      subtitle: allegiance,
      status: height || undefined,
      statusVariant: "gold",
      imageSrc: titan.img,
      imageAlt: titan.name,
      mediaAspect: "square",
      sidebarStats,
      fields,
      trigger: nav?.trigger ?? null,
    },
    { pushHistory: nav?.pushHistory },
  );
}

export async function openEpisodeDetail(
  episode: Episode,
  nav?: ModalNavOptions,
): Promise<void> {
  const seq = ++openSeq;
  const index = await loadArchiveIndex().catch(() => null);
  if (seq !== openSeq) return;

  const seasonLabel = getSeasonLabel(episode);

  const seenTitanIds = new Set<number>();
  const titanTags: DetailTag[] = [];
  const seenCharIds = new Set<number>();
  const charTags: DetailTag[] = [];

  for (const ref of episode.characters ?? []) {
    const titanId = extractRefId(ref, "titans");
    if (titanId != null) {
      if (seenTitanIds.has(titanId)) continue;
      seenTitanIds.add(titanId);
      const titan = index?.titanById.get(titanId);
      if (titan) {
        titanTags.push({
          label: titan.name,
          variant: "crimson",
          onClick: () => {
            void openTitanDetail(titan, { pushHistory: true });
          },
        });
      }
      continue;
    }

    const charId = extractRefId(ref, "characters");
    if (charId != null) {
      if (seenCharIds.has(charId)) continue;
      seenCharIds.add(charId);
      const character = index?.characterById.get(charId);
      if (character) {
        charTags.push({
          label: character.name,
          variant: "gold",
          onClick: () => {
            void openCharacterDetail(character, { pushHistory: true });
          },
        });
      }
    }
  }

  const sidebarStats = compactStats([
    { label: "Episode", value: episode.episode },
    { label: "Season", value: seasonLabel },
    { label: "Characters", value: charTags.length > 0 ? String(charTags.length) : "" },
    { label: "Titans", value: titanTags.length > 0 ? String(titanTags.length) : "" },
  ]);

  const fields: DetailField[] = [
    {
      label: "Titans Featured",
      tags: titanTags,
      fullWidth: true,
    },
    {
      label: "Characters Appearing",
      tags: charTags,
      fullWidth: true,
    },
  ];

  openDetailModal(
    {
      title: episode.name,
      subtitle: `${seasonLabel} · ${episode.episode}`,
      status: episode.episode,
      statusVariant: "gold",
      imageSrc: episode.img,
      imageAlt: `Thumbnail for ${episode.episode}: ${episode.name}`,
      mediaAspect: "video",
      sidebarStats,
      fields,
      trigger: nav?.trigger ?? null,
    },
    { pushHistory: nav?.pushHistory },
  );
}
