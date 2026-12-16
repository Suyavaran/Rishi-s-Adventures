/**
 * Preloads images and JSON relative to the page (works under any GitHub Pages
 * sub-directory), reporting progress. Procedural art is built after loading.
 */
export class AssetLoader {
  constructor(base = document.baseURI) {
    this.base = base;
    this.images = {};
    this.json = {};
    this.loaded = 0;
    this.total = 0;
    this.errors = [];
  }

  url(path) {
    return new URL(path, this.base).href;
  }

  loadImage(key, path) {
    this.total++;
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        this.images[key] = img;
        this.loaded++;
        resolve(img);
      };
      img.onerror = () => {
        this.errors.push(`image ${path}`);
        this.loaded++;
        resolve(null);
      };
      img.src = this.url(path);
    });
  }

  async loadJSON(key, path) {
    this.total++;
    try {
      const res = await fetch(this.url(path));
      if (!res.ok) throw new Error(res.status);
      this.json[key] = await res.json();
    } catch (e) {
      this.errors.push(`json ${path}: ${e}`);
    }
    this.loaded++;
    return this.json[key];
  }

  get progress() {
    return this.total ? this.loaded / this.total : 1;
  }
}
