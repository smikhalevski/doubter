/**
 * Keywords that describe a value but don't constrain it. They are stored as shape annotations.
 */
const annotationKeywords: readonly string[] = [
  'title',
  'description',
  'examples',
  'deprecated',
  'readOnly',
  'writeOnly',
  'format',
];

/**
 * Returns the dictionary that has only {@link annotationKeywords annotation keywords} of the source.
 */
export function pickAnnotations(source: Record<string, any>): Record<string, any> {
  const annotations: Record<string, any> = {};
  const keywords = Object.keys(source);

  for (let i = 0; i < keywords.length; ++i) {
    const keyword = keywords[i];

    if (annotationKeywords.includes(keyword) && source[keyword] !== undefined) {
      annotations[keyword] = source[keyword];
    }
  }

  return annotations;
}
