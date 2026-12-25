export const AI_COVER_SMART_RANDOM_VARIANT = 'smart-random'

export function isAiCoverSmartRandomVariant(variant) {
  return !variant || variant === AI_COVER_SMART_RANDOM_VARIANT
}

export function findAiCoverPromptOption(variant, prompts = []) {
  return (Array.isArray(prompts) ? prompts : []).find((item) => item.variant === variant) || null
}

export function filterCoverPromptsForMode(prompts = [], coverMode = '') {
  const list = Array.isArray(prompts) ? prompts : []
  if (coverMode === 'builtin') {
    return list.filter(
      (item) => item && item.variant !== AI_COVER_SMART_RANDOM_VARIANT && String(item.image_model || '').trim()
    )
  }
  if (coverMode === 'ai') {
    return list.filter(
      (item) =>
        item &&
        (item.variant === AI_COVER_SMART_RANDOM_VARIANT || !String(item.image_model || '').trim())
    )
  }
  return list
}
