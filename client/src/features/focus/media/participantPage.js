export function participantPage(members, userId, streams, requestedPage = 0, includeLocal = false) {
  const remote = new Map(streams.map((item) => [item.identity, item]))
  const ordered = members.filter((member) => includeLocal || member.id !== userId).map((member) => ({ ...member, stream: remote.get(member.media_identity) }))
    .sort((a, b) => Number(Boolean(b.stream?.camera ?? b.camera_published)) - Number(Boolean(a.stream?.camera ?? a.camera_published)) || a.joined_at.localeCompare(b.joined_at) || a.id - b.id)
  const pages = Math.max(1, Math.ceil(ordered.length / 16))
  const current = Math.max(0, Math.min(requestedPage, pages - 1))
  return { pages, current, shown: ordered.slice(current * 16, current * 16 + 16) }
}

export function wantsSubscription(source, identity, visible) {
  return source === 'microphone' || (source === 'camera' && visible.has(identity))
}
