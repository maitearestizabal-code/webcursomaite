import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseServerClient } from '@/lib/supabase/server'

export interface LessonProgressRepo {
  /** IDs de lecciones que esta alumna ya marco como completadas, para un set de lecciones dado. */
  listCompletedLessonIds(profileId: string, lessonIds: string[]): Promise<Set<string>>
  markComplete(profileId: string, lessonId: string): Promise<void>
  markIncomplete(profileId: string, lessonId: string): Promise<void>
}

export function createLessonProgressRepo(
  supabase: SupabaseClient = getSupabaseServerClient()
): LessonProgressRepo {
  return {
    async listCompletedLessonIds(profileId, lessonIds) {
      if (lessonIds.length === 0) return new Set()
      const { data, error } = await supabase
        .from('lesson_progress')
        .select('lesson_id')
        .eq('profile_id', profileId)
        .in('lesson_id', lessonIds)
      if (error) throw error
      return new Set((data ?? []).map((row) => row.lesson_id as string))
    },

    async markComplete(profileId, lessonId) {
      // upsert: si ya estaba marcada, no falla por el unique(profile_id, lesson_id).
      const { error } = await supabase
        .from('lesson_progress')
        .upsert(
          { profile_id: profileId, lesson_id: lessonId },
          { onConflict: 'profile_id,lesson_id', ignoreDuplicates: true }
        )
      if (error) throw error
    },

    async markIncomplete(profileId, lessonId) {
      const { error } = await supabase
        .from('lesson_progress')
        .delete()
        .eq('profile_id', profileId)
        .eq('lesson_id', lessonId)
      if (error) throw error
    },
  }
}
