declare module "page-flip/dist/js/page-flip.module.js" {
  export type FlipState = "user_fold" | "fold_corner" | "flipping" | "read";
  export type FlipOrientation = "portrait" | "landscape";

  export class PageFlip {
    constructor(element: HTMLElement, settings: Record<string, unknown>);
    loadFromHTML(items: HTMLElement[]): void;
    updateFromHtml(items: HTMLElement[]): void;
    getSettings(): Record<string, unknown> & { disableFlipByClick: boolean };
    getRender(): { finishAnimation(): void };
    getUI(): { destroy(): void };
    update(): void;
    on(event: "flip", handler: (e: { data: number }) => void): PageFlip;
    on(event: "changeState", handler: (e: { data: FlipState }) => void): PageFlip;
    on(event: "changeOrientation", handler: (e: { data: FlipOrientation }) => void): PageFlip;
    flip(page: number): void;
    flipNext(): void;
    flipPrev(): void;
    turnToPage(page: number): void;
    getCurrentPageIndex(): number;
    getPageCount(): number;
    getOrientation(): FlipOrientation;
    getState(): FlipState;
  }
}
