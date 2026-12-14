/** Laravel API atbilžu formas (fretline-backend, routes/api.php). */

export type Difficulty = 'absolute_beginner' | 'beginner' | 'intermediate' | 'advanced'

export interface ApiSongListItem {
  id: number
  title: string
  artist: { id: number; name: string }
  genre: string | null
  difficulty: Difficulty
  key: string | null
  capo: number
  tuning: string
  tempo: number | null
  year: number | null
  cover_url: string | null
  views: number
  is_featured: boolean
}

export interface ApiSong extends ApiSongListItem {
  sheet: string
  strumming: string | null
  audio_url: string | null
  youtube_url: string | null
}

export interface ApiGenre {
  id: number
  name: string
  songs_count: number
}

export interface ApiArtist {
  id: number
  name: string
  bio: string | null
  photo_url: string | null
  songs: ApiSongListItem[]
}

export interface ApiCollection {
  id: number
  title: string
  description: string
  cover_url: string | null
  songs_count: number
  songs?: ApiSongListItem[]
}

export interface ApiCourseListItem {
  id: number
  title: string
  description: string
  topic: string
  level: Difficulty
  teacher: string
  cover_url: string | null
  lessons_count: number
  total_minutes: number
}

export interface ApiLessonRef {
  id: number
  position: number
  title: string
  minutes: number
}

export interface ApiCourse extends ApiCourseListItem {
  lessons: ApiLessonRef[]
}

export interface ApiLesson {
  id: number
  course: { id: number; title: string }
  position: number
  title: string
  content: string
  minutes: number
  video_url: string | null
  image_url: string | null
  audio_url: string | null
  chords: string[]
  song: { id: number; title: string } | null
  prev_id: number | null
  next_id: number | null
}

export interface ApiChordTip {
  id: number
  name: string
  shape: string
  level: 'basic' | 'advanced'
  tip: string
}

export interface ApiHome {
  featured: ApiSongListItem | null
  popular: ApiSongListItem[]
  newest: ApiSongListItem[]
  collections: ApiCollection[]
  courses: ApiCourseListItem[]
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  absolute_beginner: 'Absolute beginner',
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}
