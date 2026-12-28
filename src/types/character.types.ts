export interface Character {
  id: number;
  name: string;
  img: string | null;
  alias?: string | string[] | null;
  species?: string | string[] | null;
  gender?: string | null;
  age?: string | number | null;
  height?: string | null;
  birthplace?: string | null;
  status: string | null;
  occupation: string | null;
  residence: string | null;
  allegiance?: string | string[] | null;
  abilities?: string[] | null;
  roles: string[];
  groups?: Array<{ name?: string; sub_groups?: string[] }>;
  relatives?: Array<{ family?: string; members?: string[] }>;
  episodes?: string[];
  [key: string]: unknown;
}

export interface CharactersResponse {
  results: Character[];
}
