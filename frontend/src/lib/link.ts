/** Only web links: `javascript:` or `data:` would run in the page of whoever opens it. */
export function isWebLink(url: string): boolean {
  return /^https?:\/\/[^\s/]\S*$/i.test(url) && URL.canParse(url)
}

export function linkProblem(url: string): string | undefined {
  return isWebLink(url) ? undefined : 'Enter a link that starts with https:// or http://'
}
