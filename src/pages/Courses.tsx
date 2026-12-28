import { useMemo } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Folder,
  Layers,
  Play,
  RotateCcw,
  User,
} from 'lucide-react'
import { Empty, Page, SearchBox, href, useSite } from '../core/Site'
import { courseTerms, matchesSearchTokens } from '../core/search'
import {
  ActiveFilterBar,
  ResourceFilters,
  extractCourseGroups,
  getSafeExternalUrl,
  getUrlHostLabel,
} from './ResourceFilters'
import type { FilterChip } from './ResourceFilters'
import './resources.css'

export default function Courses(): ReactNode {
  const { params, update, catalog } = useSite()

  const query = params.q?.trim() ?? ''
  const selectedGroup = params.group?.trim() ?? ''
  const selectedCourse = params.course?.trim() ?? ''

  const courseMap = useMemo(() => {
    return new Map(catalog.courses.map((course) => [course.id, course]))
  }, [catalog.courses])

  const available = useMemo(() => {
    const ids = new Set(catalog.videos.map(v => v.courseId))
    return catalog.courses.filter(course => ids.has(course.id))
  }, [catalog.courses, catalog.videos])
  const courseGroups = useMemo(() => extractCourseGroups(available), [available])

  const searchFiltered = useMemo(() => {
    return catalog.videos.filter((video) => {
      const course = courseMap.get(video.courseId)
      return matchesSearchTokens(query, [
        video.title,
        video.teacher,
        courseTerms(course?.name),
        course?.group,
      ])
    })
  }, [catalog.videos, courseMap, query])

  const { groupCounts, courseCounts, totalInAllCourses } = useMemo(() => {
    const gCounts = new Map<string, number>()
    const cCounts = new Map<string, number>()
    let allCoursesTotal = 0

    for (const video of searchFiltered) {
      const course = courseMap.get(video.courseId)
      const groupName = course?.group.trim() ?? ''

      if (groupName) {
        gCounts.set(groupName, (gCounts.get(groupName) ?? 0) + 1)
      }

      if (selectedGroup && groupName !== selectedGroup) continue
      allCoursesTotal += 1
      if (video.courseId) {
        cCounts.set(video.courseId, (cCounts.get(video.courseId) ?? 0) + 1)
      }
    }

    return {
      groupCounts: gCounts,
      courseCounts: cCounts,
      totalInAllCourses: allCoursesTotal,
    }
  }, [searchFiltered, courseMap, selectedGroup])

  const filteredVideos = useMemo(() => {
    return searchFiltered.filter((video) => {
      const course = courseMap.get(video.courseId)
      if (selectedGroup && course?.group.trim() !== selectedGroup) return false
      if (selectedCourse && video.courseId !== selectedCourse) return false
      return true
    })
  }, [searchFiltered, courseMap, selectedGroup, selectedCourse])

  const handleSelectGroup = (group: string) => {
    const currentCourseObj = selectedCourse ? courseMap.get(selectedCourse) : undefined
    const shouldDropCourse =
      Boolean(group) && Boolean(selectedCourse) && currentCourseObj?.group.trim() !== group
    update({
      group: group || undefined,
      course: shouldDropCourse ? undefined : selectedCourse || undefined,
    })
  }

  const handleSelectCourse = (courseId: string) => {
    if (!courseId) {
      update({ course: undefined })
      return
    }
    const targetCourse = courseMap.get(courseId)
    const nextGroup =
      selectedGroup && targetCourse && targetCourse.group.trim() !== selectedGroup
        ? targetCourse.group.trim() || undefined
        : selectedGroup || undefined
    update({
      course: courseId,
      group: nextGroup,
    })
  }

  const clearAllFilters = () => {
    update({
      q: undefined,
      group: undefined,
      course: undefined,
    })
  }

  const chips: FilterChip[] = []
  if (query) {
    chips.push({
      key: 'q',
      label: `关键词 ${query}`,
      onRemove: () => update({ q: undefined }),
    })
  }
  if (selectedGroup) {
    chips.push({
      key: 'group',
      label: selectedGroup,
      onRemove: () => handleSelectGroup(''),
    })
  }
  if (selectedCourse) {
    const courseName = courseMap.get(selectedCourse)?.name ?? selectedCourse
    chips.push({
      key: 'course',
      label: courseName,
      onRemove: () => update({ course: undefined }),
    })
  }

  const sidebarFilterCount = (selectedCourse ? 1 : 0) + (selectedGroup ? 1 : 0)
  const isCatalogEmpty = catalog.videos.length === 0
  const libraryHref = href('/library', selectedCourse ? { course: selectedCourse } : undefined)

  return (
    <Page
      title="精选网课"
      sub={<span className="res-sub-note">点击进入课程主页，观看要求以开课平台为准</span>}
      right={<SearchBox placeholder="搜索课程或教师" label="搜索" />}
    >
      <div className="res-topbar">
        <div className="res-tabs-scroll">
          <div className="tabs res-tabs" role="tablist" aria-label="课程分组">
            <button
              type="button"
              role="tab"
              aria-selected={!selectedGroup}
              className={`res-tab-btn${!selectedGroup ? ' active' : ''}`}
              onClick={() => handleSelectGroup('')}
            >
              <Layers size={15} aria-hidden="true" />
              <span>全部网课</span>
              <span className="res-tab-count">{searchFiltered.length}</span>
            </button>
            {courseGroups.map((groupName) => {
              const isActive = selectedGroup === groupName
              return (
                <button
                  key={groupName}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`res-tab-btn${isActive ? ' active' : ''}`}
                  onClick={() => handleSelectGroup(groupName)}
                >
                  <Folder size={15} aria-hidden="true" />
                  <span>{groupName}</span>
                  <span className="res-tab-count">{groupCounts.get(groupName) ?? 0}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="res-topbar-right">
          <span className="res-topbar-meta">共 {filteredVideos.length} 门网课</span>
        </div>
      </div>

      <div className="res-layout">
        <ResourceFilters
          panelId="courses-filter-panel"
          courses={available}
          selectedGroup={selectedGroup}
          selectedCourse={selectedCourse}
          courseCounts={courseCounts}
          totalInAllCourses={totalInAllCourses}
          showGroupFilter={false}
          onSelectCourse={handleSelectCourse}
          activeFilterCount={sidebarFilterCount}
          onClearAll={clearAllFilters}
          clearLabel="清除条件"
        />

        <div className="res-main">
          {(!isCatalogEmpty || chips.length > 0) && (
            <ActiveFilterBar
              total={filteredVideos.length}
              unit="门网课"
              chips={chips}
              onClearAll={clearAllFilters}
              clearLabel="清除条件"
            />
          )}

          {isCatalogEmpty ? (
            <div className="res-empty-wrap">
              <Empty
                title="暂未收录网课"
                detail="当前还没有收录公开网课，可先看看学习资料页或使用帮助"
              >
                <div className="res-empty-actions">
                  <a className="btn primary res-empty-btn" href={href('/library')}>
                    <BookOpen size={15} aria-hidden="true" />
                    <span>查看全部资料</span>
                  </a>
                  {chips.length > 0 && (
                    <button
                      type="button"
                      className="btn res-empty-btn"
                      onClick={clearAllFilters}
                    >
                      <RotateCcw size={15} aria-hidden="true" />
                      <span>清除条件</span>
                    </button>
                  )}
                </div>
              </Empty>
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="res-empty-wrap">
              <Empty
                title="没有找到符合条件的网课"
                detail="可以清除筛选条件重新浏览，也可以前往资料库查看相关内容"
              >
                <div className="res-empty-actions">
                  <button
                    type="button"
                    className="btn primary res-empty-btn"
                    onClick={clearAllFilters}
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    <span>清除条件</span>
                  </button>
                  <a className="btn res-empty-btn" href={libraryHref}>
                    <BookOpen size={15} aria-hidden="true" />
                    <span>查看资料</span>
                  </a>
                </div>
              </Empty>
            </div>
          ) : (
            <div className="res-grid">
              {filteredVideos.map((video) => {
                const course = courseMap.get(video.courseId)
                const groupLabel = course?.group.trim() ?? ''
                const safeUrl = getSafeExternalUrl(video.url)
                const hostLabel = safeUrl ? getUrlHostLabel(safeUrl) : null

                return (
                  <article key={video.id} className="res-card">
                    <div className="res-video-cover" aria-hidden="true">
                      <div className="res-cover-top">
                        {groupLabel && <span className="res-cover-tag">{groupLabel}</span>}
                      </div>
                      <div className="res-screen">
                        <span className="res-screen-play">
                          <Play size={14} />
                        </span>
                        <span className="res-screen-bar">
                          <span className="res-screen-bar-fill" />
                        </span>
                      </div>
                    </div>

                    <div className="res-card-body">
                      <h3 className="res-card-title" title={video.title}>
                        {video.title}
                      </h3>

                      {course && (
                        <div className="res-card-course">
                          <BookOpen size={14} aria-hidden="true" />
                          <span className="res-card-course-name" title={course.name}>
                            {course.name}
                          </span>
                        </div>
                      )}

                      {video.teacher.trim() && (
                        <div className="res-card-meta">
                          <span className="res-meta-item">
                            <User size={13} aria-hidden="true" />
                            <span>{video.teacher}</span>
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="res-card-footer">
                      <span className="res-card-host" title={hostLabel ?? undefined}>
                        {hostLabel ?? '公开网课'}
                      </span>
                      {safeUrl ? (
                        <a
                          className="res-card-link"
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span>前往观看</span>
                          <ArrowUpRight size={14} aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="res-card-link-disabled" aria-disabled="true">
                          暂未提供链接
                        </span>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </Page>
  )
}
