// Synthetic identifiers for isolated checks only. No part of this module is imported by src/.
export const fixture = () => ({
  schemaVersion: 1,
  courses: [{ id:'a', name:'校验课程甲', group:'测试' }],
  materials: [{ id:'m', title:'校验资料甲', courseId:'a', year:2023, category:'真题', pages:2, hasAnswer:false, date:'2024-01-09', downloads:0, url:'./files/test.pdf' }],
  questions: [{ id:'q', stem:'校验条目甲', courseId:'a', kind:'填空题', source:'真题', topics:['标签甲'], choices:[], answer:'校验答案甲', explanation:'', materialId:'m', page:2 }],
  videos: [{id:'v', title:'校验视频甲', courseId:'a', teacher:'', url:'https://example.org/path'}],
})
