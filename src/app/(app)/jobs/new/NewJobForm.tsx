"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createJobAction } from "@/app/actions/jobs";
import { sendImage, shrink } from "@/app/components/shrink";

const MAX = 6;
type Photo = { url: string; blob: Blob };

export function NewJobForm() {
  const router = useRouter();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Set once the job is saved, so trying again only sends the photos that are left.
  const jobId = useRef<string | null>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  async function add(e: React.ChangeEvent<HTMLInputElement>) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    setError(files.length + photos.length > MAX ? `Up to ${MAX} photos. We kept the first ones.` : null);
    for (const f of files.slice(0, MAX - photos.length)) {
      try {
        const blob = await shrink(f, 1600, "image/jpeg");
        const url = URL.createObjectURL(blob);
        urls.current.push(url);
        setPhotos((x) => [...x, { url, blob }]);
      } catch {
        setError(`${f.name} isn't a photo we can read. Use a JPEG or PNG.`);
      }
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setError(null);
    setBusy("Sending…");
    try {
      if (!jobId.current) {
        const r = await createJobAction({ customerName: String(f.get("customerName")), address: String(f.get("address")), notes: String(f.get("notes")) });
        if ("error" in r) { setError(r.error); setBusy(null); return; }
        jobId.current = r.id;
      }
      for (let i = 0; i < photos.length; i++) {
        setBusy(`Sending photo ${i + 1} of ${photos.length}…`);
        const err = await sendImage(`/api/jobs/${jobId.current}/photos`, photos[i].blob);
        if (err) {
          setPhotos(photos.slice(i));
          setError(`Your notes are in, but a photo didn't go through. ${err}`);
          setBusy(null);
          return;
        }
      }
      router.push(`/jobs/${jobId.current}`);
    } catch {
      setError("No connection. Nothing you typed is lost, so try again.");
      setBusy(null);
    }
  }

  return (
    <form onSubmit={submit} className="card">
      <div className="grid2">
        <div className="field"><label htmlFor="customerName">Customer&apos;s name</label><input id="customerName" name="customerName" type="text" required maxLength={80} autoComplete="off" /></div>
        <div className="field"><label htmlFor="address">Job address</label><input id="address" name="address" type="text" required maxLength={160} autoComplete="off" /></div>
      </div>
      <div className="field">
        <label htmlFor="notes">The job and your prices</label>
        <textarea
          id="notes" name="notes" rows={9} required maxLength={6000}
          placeholder={"Repaint outside of house, stucco. Wash and prep 1950, prime 620, walls 2 coats 3100, trim 1480. 5 days, can start Jan 11. Not doing the fence or any rotten wood."}
        />
        <div className="hint">Include a price for each part or one total, how many days, when you can start, and anything you&apos;re not doing. Leave out Social Security numbers and tax or medical papers.</div>
      </div>
      <div className="field">
        <label htmlFor="photos">Photos, if you have them</label>
        {photos.length > 0 && (
          <div className="photos">
            {photos.map((p, i) => (
              <div className="pick" key={p.url}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Photo ${i + 1}`} />
                <button type="button" onClick={() => setPhotos(photos.filter((x) => x !== p))}>Remove</button>
              </div>
            ))}
          </div>
        )}
        {photos.length < MAX && <label className="btn secondary filebtn">Add photos<input id="photos" type="file" accept="image/jpeg,image/png" multiple onChange={add} /></label>}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      <button className="btn" disabled={!!busy}>{busy ?? "Send the job"}</button>
    </form>
  );
}
