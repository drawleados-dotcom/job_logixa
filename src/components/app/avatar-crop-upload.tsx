"use client";

import * as React from "react";
import { Check, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { uploadAvatarAction } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const FRAME_SIZE = 240;
const OUTPUT_SIZE = 512;
const MAX_SOURCE_BYTES = 20 * 1024 * 1024;

export function AvatarCropUpload({ children, className, title }: { children: React.ReactNode; className?: string; title?: string }) {
  const router = useRouter();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const imageRef = React.useRef<HTMLImageElement>(null);
  const dragRef = React.useRef<{ pointerId: number; x: number; y: number; left: number; top: number } | null>(null);
  const [open, setOpen] = React.useState(false);
  const [source, setSource] = React.useState<string | null>(null);
  const [imageSize, setImageSize] = React.useState<{ width: number; height: number } | null>(null);
  const [zoom, setZoom] = React.useState(1);
  const [position, setPosition] = React.useState({ x: 0, y: 0 });
  const [pending, start] = React.useTransition();

  React.useEffect(() => () => { if (source) URL.revokeObjectURL(source); }, [source]);

  const baseScale = imageSize ? Math.max(FRAME_SIZE / imageSize.width, FRAME_SIZE / imageSize.height) : 1;
  const renderedWidth = (imageSize?.width ?? FRAME_SIZE) * baseScale * zoom;
  const renderedHeight = (imageSize?.height ?? FRAME_SIZE) * baseScale * zoom;
  const clampPosition = (value: number, rendered: number) => Math.min(0, Math.max(FRAME_SIZE - rendered, value));

  function resetEditor() {
    setOpen(false);
    setSource(null);
    setImageSize(null);
    setZoom(1);
    setPosition({ x: 0, y: 0 });
  }

  function chooseFile(file?: File) {
    if (!file) return;
    const valid = ["image/jpeg", "image/png", "image/webp"].includes(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
    if (!valid) { toast.error("Choose a JPG, PNG, or WebP image"); return; }
    if (file.size > MAX_SOURCE_BYTES) { toast.error("Choose an image smaller than 20 MB"); return; }
    setImageSize(null);
    setZoom(1);
    setPosition({ x: 0, y: 0 });
    setSource(URL.createObjectURL(file));
    setOpen(true);
  }

  function onImageLoad(event: React.SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
    if (!width || !height) { toast.error("This image could not be opened"); resetEditor(); return; }
    const fit = Math.max(FRAME_SIZE / width, FRAME_SIZE / height);
    setImageSize({ width, height });
    setPosition({ x: (FRAME_SIZE - width * fit) / 2, y: (FRAME_SIZE - height * fit) / 2 });
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!imageSize) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: position.x, top: position.y };
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setPosition({
      x: clampPosition(drag.left + event.clientX - drag.x, renderedWidth),
      y: clampPosition(drag.top + event.clientY - drag.y, renderedHeight),
    });
  }

  function onZoomChange(nextZoom: number) {
    if (!imageSize) return;
    const oldWidth = imageSize.width * baseScale * zoom;
    const oldHeight = imageSize.height * baseScale * zoom;
    const nextWidth = imageSize.width * baseScale * nextZoom;
    const nextHeight = imageSize.height * baseScale * nextZoom;
    const focusX = (FRAME_SIZE / 2 - position.x) / oldWidth;
    const focusY = (FRAME_SIZE / 2 - position.y) / oldHeight;
    setPosition({
      x: clampPosition(FRAME_SIZE / 2 - focusX * nextWidth, nextWidth),
      y: clampPosition(FRAME_SIZE / 2 - focusY * nextHeight, nextHeight),
    });
    setZoom(nextZoom);
  }

  async function confirmCrop() {
    const image = imageRef.current;
    if (!image || !imageSize) return;
    const scale = baseScale * zoom;
    const sourceWidth = FRAME_SIZE / scale;
    const sourceHeight = FRAME_SIZE / scale;
    const sx = Math.max(0, Math.min(imageSize.width - sourceWidth, -position.x / scale));
    const sy = Math.max(0, Math.min(imageSize.height - sourceHeight, -position.y / scale));
    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const context = canvas.getContext("2d");
    if (!context) { toast.error("Could not prepare this image"); return; }
    context.drawImage(image, sx, sy, sourceWidth, sourceHeight, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) { toast.error("Could not prepare this image"); return; }

    const form = new FormData();
    form.set("file", new File([blob], "profile-photo.png", { type: "image/png" }));
    start(async () => {
      const result = await uploadAvatarAction(form);
      if (!result.ok) { toast.error(result.error); return; }
      toast.success(result.message ?? "Profile photo updated");
      resetEditor();
      router.refresh();
    });
  }

  return (
    <>
      <button type="button" title={title} className={cn("inline-flex h-10 items-center justify-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50", className)} onClick={() => fileRef.current?.click()} disabled={pending}>
        {children}
      </button>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} onChange={(event) => { chooseFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
      <Dialog open={open} onOpenChange={(next) => { if (pending) return; if (!next) resetEditor(); else setOpen(true); }}>
        <DialogContent className="max-w-md p-4 sm:p-7">
          <DialogHeader>
            <DialogTitle>Position your profile photo</DialogTitle>
            <DialogDescription>Drag the image to position it. Adjust the zoom, then confirm to save.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div
              className="mx-auto h-[240px] w-[240px] max-w-full touch-none select-none overflow-hidden rounded-2xl bg-muted"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={() => { dragRef.current = null; }}
              onPointerCancel={() => { dragRef.current = null; }}
              aria-label="Drag photo to position it"
            >
              {source && <img ref={imageRef} src={source} alt="Profile photo crop preview" draggable={false} onLoad={onImageLoad} onError={() => { toast.error("This image could not be opened"); resetEditor(); }} className="pointer-events-none max-w-none" style={{ width: renderedWidth, height: renderedHeight, transform: `translate(${position.x}px, ${position.y}px)` }} />}
            </div>
            <label className="flex items-center gap-3 text-xs text-muted-foreground">
              <Minus className="h-4 w-4 shrink-0" />
              <input type="range" min="1" max="3" step="0.05" value={zoom} disabled={!imageSize || pending} onChange={(event) => onZoomChange(Number(event.target.value))} aria-label="Zoom profile photo" className="w-full accent-[hsl(var(--primary))]" />
              <Plus className="h-4 w-4 shrink-0" />
            </label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={resetEditor}>Cancel</Button>
            <Button type="button" disabled={!imageSize || pending} loading={pending} onClick={confirmCrop}><Check /> Use photo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
