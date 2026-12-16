import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildDesignerH5Link,
  buildDesignerMpPublicSharePath,
  buildPmQualificationH5Link,
  buildPmQualificationMpPublicSharePath,
  normalizeEstateShareBase,
  resolveEstateH5ShareUrl
} from '../utils/estate-share.mjs'

test('estate share H5 links match production web routes', () => {
  const base = 'https://ai.hi-run.net'
  assert.equal(
    buildDesignerH5Link({ name: '朱金波', store: '苏州鸿扬-北湖店' }, base),
    'https://ai.hi-run.net/share/designer?name=%E6%9C%B1%E9%87%91%E6%B3%A2&store=%E8%8B%8F%E5%B7%9E%E9%B8%BF%E6%89%AC-%E5%8C%97%E6%B9%96%E5%BA%97'
  )
  assert.equal(
    buildDesignerH5Link({ name: '张三' }, base),
    'https://ai.hi-run.net/share/designer?name=%E5%BC%A0%E4%B8%89'
  )
  assert.equal(
    buildPmQualificationH5Link({ employeeId: 'e-1', title: '李四' }, base),
    'https://ai.hi-run.net/share/pm-qualification?employeeId=e-1&title=%E6%9D%8E%E5%9B%9B'
  )
  assert.equal(normalizeEstateShareBase('https://ai.hi-run.net/'), 'https://ai.hi-run.net')
  assert.equal(buildDesignerH5Link({ name: '' }, base), '')
  assert.equal(buildPmQualificationH5Link({ employeeId: '' }, base), '')
  assert.match(
    buildDesignerMpPublicSharePath({ name: '张三', store: '店A' }),
    /estate-public-share\?kind=designer&name=/
  )
  assert.match(
    buildPmQualificationMpPublicSharePath({ employeeId: 'e-1', title: '李四' }),
    /estate-public-share\?kind=pm&employeeId=e-1/
  )
  assert.equal(
    resolveEstateH5ShareUrl({ kind: 'designer', name: '张三' }),
    'https://ai.hi-run.net/share/designer?name=%E5%BC%A0%E4%B8%89'
  )
})