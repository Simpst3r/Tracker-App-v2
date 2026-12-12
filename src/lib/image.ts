/** Read an image file and shrink it so config stays small. */
export function pickImage(opts: { w: number; h: number; fit: "cover" | "contain"; type?: "image/png" | "image/jpeg" }): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp,image/gif,image/svg+xml";
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement("canvas");
          c.width = opts.w;
          c.height = opts.h;
          const ctx = c.getContext("2d")!;
          const s = opts.fit === "cover" ? Math.max(opts.w / img.width, opts.h / img.height) : Math.min(opts.w / img.width, opts.h / img.height);
          const w = img.width * s, h = img.height * s;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(img, (opts.w - w) / 2, (opts.h - h) / 2, w, h);
          resolve(c.toDataURL(opts.type ?? "image/png", 0.85));
        };
        img.onerror = () => resolve(null);
        img.src = String(reader.result);
      };
      reader.readAsDataURL(f);
    };
    input.click();
  });
}
