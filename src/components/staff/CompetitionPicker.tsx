"use client";

import { useEffect, useState } from "react";
import { staffApi } from "@/lib/client/api";
import { COMPETITION_STATUS_LABEL } from "@/lib/labels";
import type { Competition } from "@/lib/types";
import { Select } from "../ui";

export function useCompetitionList(reloadKey = 0) {
  const [list, setList] = useState<Competition[] | null>(null);
  useEffect(() => {
    staffApi<{ competitions: Competition[] }>("list")
      .then((r) => setList(r.competitions))
      .catch(() => setList([]));
  }, [reloadKey]);
  return list;
}

export function CompetitionPicker({ list, value, onChange }: { list: Competition[]; value: string | null; onChange: (id: string) => void }) {
  return (
    <Select value={value ?? ""} onChange={(e) => onChange(e.target.value)} className="max-w-xs">
      <option value="" disabled>Alege competiția…</option>
      {list.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name} ({COMPETITION_STATUS_LABEL[c.status]})
        </option>
      ))}
    </Select>
  );
}
