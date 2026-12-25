import { useCallback, useEffect, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";

type Props = {
  file: File | null;
  open: boolean;
  label?: string;
  onCancel: () => void;
  onCropped: (file: File) => void;
};

/** Lets the user crop the seal photo down to the number before OCR runs. */
export function SealCropDialog({ file, open, label, onCancel, onCropped }: Props) {
  const [src, setSrc] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) {
      setSrc("");
      return;
    }
    const url = URL.createObjectURL(file);
    setSrc(url);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setArea(null);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  async function confirm() {
    if (!file || !src || !area) return;
    setBusy(true);
    try {
      const blob = await cropToBlob(src, area);
      const name = file.name.replace(/\.\w+$/, "") || "seal";
      onCropped(new File([blob], `${name}-crop.jpg`, { type: "image/jpeg" }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onCancel()}>
      <DialogContent className="max-w-xl gap-3 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Crop seal number</DialogTitle>
          <DialogDescription>
            {label ? `Drag and zoom so only the ${label.toLowerCase()} is inside the box.` : "Drag and zoom so only the seal number is inside the box."} Then confirm to read it.
          </DialogDescription>
        </DialogHeader>
        <div className="relative h-[min(55vh,420px)] overflow-hidden rounded-md bg-black">
          {src && (
            <Cropper
              image={src}
              crop={crop}
              zoom={zoom}
              aspect={4}
              minZoom={1}
              maxZoom={4}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onComplete}
              showGrid
              restrictPosition
            />
          )}
        </div>
        <div className="flex items-center gap-3 px-1">
          <span className="w-12 shrink-0 text-xs text-muted-foreground">Zoom</span>
          <Slider
            min={1}
            max={4}
            step={0.05}
            value={[zoom]}
            onValueChange={(v) => setZoom(v[0] ?? 1)}
            aria-label="Zoom"
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" disabled={busy || !area} onClick={confirm}>
            {busy ? "Cropping…" : "Use crop & read number"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.addEventListener("load", () => resolve(img));
    img.addEventListener("error", () => reject(new Error("Could not load the photo")));
    img.src = src;
  });
}

async function cropToBlob(src: string, area: Area) {
  const image = await loadImage(src);
  const canvas = document.createElement("canvas");
  const w = Math.max(1, Math.round(area.width));
  const h = Math.max(1, Math.round(area.height));
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not crop the photo");
  ctx.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("Could not crop the photo");
  return blob;
}
