export interface Titan {
  id: number;
  name: string;
  img: string;
  height: string;
  abilities: string[];
  alias?: string | string[] | null;
  species?: string | string[] | null;
  current_inheritor?: string | { name?: string } | null;
  current_inheritor_id?: number | null;
  former_inheritors?: Array<string | { name?: string }> | null;
  former_inheritor_ids?: number[];
  allegiance?: string | null;
  description?: string | null;
  [key: string]: unknown;
}

export interface TitansResponse {
  results: Titan[];
}
