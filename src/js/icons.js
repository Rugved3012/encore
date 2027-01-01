// Only the icons the site uses, drawn as strings so templates can hold them.
import {
  ArrowUpRight, AudioLines, Captions, Compass, Copy, Download, Ellipsis, Heart, Library, Link, Lightbulb, Maximize, Mic, MicOff, MicVocal,
  Music2, PartyPopper, Pause, Play, Search, Shuffle, SlidersHorizontal, Swords, Upload, Users, Volume2, X,
} from 'lucide'

const set = {
  'arrow-up-right': ArrowUpRight, 'audio-lines': AudioLines, captions: Captions, compass: Compass, copy: Copy, download: Download,
  more: Ellipsis, heart: Heart, library: Library, link: Link, light: Lightbulb, maximize: Maximize, mic: Mic, 'mic-off': MicOff,
  'mic-vocal': MicVocal, music: Music2, party: PartyPopper, pause: Pause, play: Play, search: Search, shuffle: Shuffle,
  sliders: SlidersHorizontal, swords: Swords, upload: Upload, users: Users, volume: Volume2, x: X,
}

const markup = Object.fromEntries(Object.entries(set).map(([name, parts]) => [name,
  `<svg class="i i-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${
    parts.map(([tag, a]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')}</svg>`]))

export const icon = name => markup[name] ?? ''
