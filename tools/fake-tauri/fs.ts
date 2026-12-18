// Stand-in for @tauri-apps/plugin-fs in the browser harness: files live in memory.
const files = new Map<string, Uint8Array>();

export const BaseDirectory = { AppData: 14, Download: 6 } as const;

export const exists = async (path: string) => path === "images" || files.has(path);
export const mkdir = async () => {};
export const writeFile = async (path: string, data: Uint8Array) => {
  files.set(path, data);
};
export const readFile = async (path: string) => {
  const data = files.get(path);
  if (!data) throw new Error(`no such file: ${path}`);
  return data;
};
export const readDir = async () => [] as { name: string; isFile: boolean; isDirectory: boolean }[];
export const remove = async (path: string) => {
  files.delete(path);
};
