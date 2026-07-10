/**
 * 简单日志工具，带标签前缀
 */
export const logger = {
  info: (tag: string, ...args: any[]) => console.log(`[${tag}]`, ...args),
  warn: (tag: string, ...args: any[]) => console.warn(`[${tag}]`, ...args),
  error: (tag: string, ...args: any[]) => console.error(`[${tag}]`, ...args),
}
