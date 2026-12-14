import ArticleTemplateManager from "@/components/article-template-manager";
import { PageHeader } from "@/components/ui";
import { requireEditor } from "@/lib/auth";
import { getRecords } from "@/lib/pocketbase/server";
import type { ArticleTemplate } from "@/types/database";

export default async function ArticleTemplatesPage() {
  const user = await requireEditor();
  let templates: ArticleTemplate[] = [];

  try {
    const response = await getRecords<ArticleTemplate>("article_templates", {
      fields: "id,name,description,summary,category,company_id,updated_at,created_at",
      sort: "name",
      perPage: 200,
    });
    templates = response.items;
  } catch {
    templates = [];
  }

  return (
    <div className="page-narrow">
      <PageHeader
        title="Templates"
        description="Start new articles from a saved structure. Save one from any article's editor."
        back={{ href: "/articles", label: "Articles" }}
      />
      <ArticleTemplateManager templates={templates} canDelete={user.role === "admin"} />
    </div>
  );
}
