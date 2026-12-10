import type { Root } from "mdast";

const NBSP = " ";
const SHORT_WORDS = "в|у|с|со|о|об|к|ко|по|из|от|до|на|и|но|да|за|над|под|при|для|про|без";
const GLUE_RULE = new RegExp(`(^|\\s)(${SHORT_WORDS})[ \\t]+(?=\\S)`, "g");

type Node = { type: string; value?: string; children?: Node[] };

export default function remarkTypography() {
  return (tree: Root) => {
    const walk = (node: Node) => {
      if (node.type === "text" && node.value) node.value = node.value.replace(GLUE_RULE, `$1$2${NBSP}`);
      node.children?.forEach(walk);
    };
    walk(tree as unknown as Node);
  };
}
