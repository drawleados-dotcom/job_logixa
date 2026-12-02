"use client";

import * as React from "react";
import { Check, Minus, Move, Plus } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { uploadAvatarAction } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const FRAME_WIDTH = 180;
const FRAME_HEIGHT = 256;
const OUTPUT_WIDTH = 450;
const OUTPUT_HEIGHT = 640;
const MAX_SOURCE_BYTES = 20 * 1024 * 1024;

export function AvatarCropUpload({ children, className, title, currentImageUrl, editClassName }: { children: React.ReactNode; className?: string; title?: string; currentImageUrl?: string | null; editClassName?: string }) {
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

  React.useEffect(() => () => { if (source?.startsWith("blob:")) URL.revokeObjectURL(source); }, [source]);

  const baseScale = imageSize ? Math.max(FRAME_WIDTH / imageSize.width, FRAME_HEIGHT / imageSize.height) : 1;
  const renderedWidth = (imageSize?.width ?? FRAME_WIDTH) * baseScale * zoom;
  const renderedHeight = (imageSize?.height ?? FRAME_HEIGHT) * baseScale * zoom;
  const clampPosition = (value: number, rendered: number, frame: number) => Math.min(0, Math.max(frame - rendered, value));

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

  function editCurrentPhoto() {
    if (!currentImageUrl) return;
    setImageSize(null);
    setZoom(1);
    setPosition({ x: 0, y: 0 });
    setSource(currentImageUrl);
    setOpen(true);
  }

  function onImageLoad(event: React.SyntheticEvent<HTMLImageElement>) {
    const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
    if (!width || !height) { toast.error("This image could not be opened"); resetEditor(); return; }
    const fit = Math.max(FRAME_WIDTH / width, FRAME_HEIGHT / height);
    setImageSize({ width, height });
    setPosition({ x: (FRAME_WIDTH - width * fit) / 2, y: (FRAME_HEIGHT - height * fit) / 2 });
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
      x: clampPosition(drag.left + event.clientX - drag.x, renderedWidth, FRAME_WIDTH),
      y: clampPosition(drag.top + event.clientY - drag.y, renderedHeight, FRAME_HEIGHT),
    });
  }

  function onZoomChange(nextZoom: number) {
    if (!imageSize) return;
    const oldWidth = imageSize.width * baseScale * zoom;
    const oldHeight = imageSize.height * baseScale * zoom;
    const nextWidth = imageSize.width * baseScale * nextZoom;
    const nextHeight = imageSize.height * baseScale * nextZoom;
    const focusX = (FRAME_WIDTH / 2 - position.x) / oldWidth;
    const focusY = (FRAME_HEIGHT / 2 - position.y) / oldHeight;
    setPosition({
      x: clampPosition(FRAME_WIDTH / 2 - focusX * nextWidth, nextWidth, FRAME_WIDTH),
      y: clampPosition(FRAME_HEIGHT / 2 - focusY * nextHeight, nextHeight, FRAME_HEIGHT),
    });
    setZoom(nextZoom);
  }

  async function confirmCrop() {
    const image = imageRef.current;
    if (!image || !imageSize) return;
    const scale = baseScale * zoom;
    const sourceWidth = FRAME_WIDTH / scale;
    const sourceHeight = FRAME_HEIGHT / scale;
    const sx = Math.max(0, Math.min(imageSize.width - sourceWidth, -position.x / scale));
    const sy = Math.max(0, Math.min(imageSize.height - sourceHeight, -position.y / scale));
    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_WIDTH;
    canvas.height = OUTPUT_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) { toast.error("Could not prepare this image"); return; }
    let blob: Blob | null;
    try {
      context.drawImage(image, sx, sy, sourceWidth, sourceHeight, 0, 0, OUTPUT_WIDTH, OUTPUT_HEIGHT);
      blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    } catch {
      toast.error("This photo cannot be edited here. Choose a new image to continue.");
      return;
    }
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
      {currentImageUrl && (
        <button type="button" title="Adjust image position" aria-label="Adjust image position" className={cn("inline-flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50", editClassName)} onClick={editCurrentPhoto} disabled={pending}>
          <Move aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} onChange={(event) => { chooseFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
      <Dialog open={open} onOpenChange={(next) => { if (pending) return; if (!next) resetEditor(); else setOpen(true); }}>
        <DialogContent className="max-w-md p-4 sm:p-7">
          <DialogHeader>
            <DialogTitle>Position your profile photo</DialogTitle>
            <DialogDescription>Drag the image to position it. Adjust the zoom, then confirm to save.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div
              className="mx-auto h-[256px] w-[180px] max-w-full touch-none select-none overflow-hidden rounded-2xl bg-muted"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={() => { dragRef.current = null; }}
              onPointerCancel={() => { dragRef.current = null; }}
              aria-label="Drag photo to position it"
            >
              {source && <img ref={imageRef} crossOrigin="anonymous" src={source} alt="Profile photo crop preview" draggable={false} onLoad={onImageLoad} onError={() => { toast.error("This image could not be opened"); resetEditor(); }} className="pointer-events-none max-w-none" style={{ width: renderedWidth, height: renderedHeight, transform: `translate(${position.x}px, ${position.y}px)` }} />}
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
