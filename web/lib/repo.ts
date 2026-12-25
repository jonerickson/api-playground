export const REPO = "https://github.com/jonerickson/api-playground";

export const fileUrl = (file: string, line: number) => `${REPO}/blob/main/${file}#L${line}`;
