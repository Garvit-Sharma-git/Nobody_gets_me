import type { FileHandover } from '@/application/ports/personal-data';

/** In a browser, a file is an ordinary download, made in the page and never sent anywhere. */
export const fileHandover: FileHandover = {
  clear() {},
  async offer(name, contents, mimeType) {
    const url = URL.createObjectURL(new Blob([contents], { type: `${mimeType};charset=utf-8` }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    // Once the browser has had time to take it.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },
};
