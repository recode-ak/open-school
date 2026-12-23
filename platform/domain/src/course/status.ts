/**
 * Статусы сущностей платформы open-school.
 * - DRAFT: черновик, виден только автору
 * - PUBLISHED: опубликован, виден всем
 * - ARCHIVED: архивирован, виден только автору и модераторам
 */
export enum Status {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
}
