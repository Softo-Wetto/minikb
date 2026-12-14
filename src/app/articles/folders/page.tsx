import ArticleFolderManager from "@/components/article-folder-manager";
import { PageHeader } from "@/components/ui";
import { requireEditor } from "@/lib/auth";
import { getArticleFolderOptions } from "@/lib/article-folders";

export default async function ArticleFoldersPage() {
  await requireEditor();

  const folders = await getArticleFolderOptions();

  return (
    <div className="page-narrow">
      <PageHeader
        title="Folders"
        description="The order here is the order used in filters and folder pickers."
        back={{ href: "/articles", label: "Articles" }}
      />
      <ArticleFolderManager initialFolders={folders} />
    </div>
  );
}
