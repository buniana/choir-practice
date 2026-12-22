import { fixtures as f, binder } from "./stage.js";
export default { title: "组件/谱夹" };
export const 书架 = () => binder(f.shelf);
export const 继续练习 = () => binder(f.resume);
export const 列表行 = () => binder(f.listItem);
export const 谱夹标题 = () => binder(f.binderHead);
export const 列表和纸页切换 = () => binder(f.binderActions);
export const 来源标签 = () => binder(f.sourceTabs);
export const 纸页 = () => binder(f.paper);
export const 底部导航 = () => binder(f.nav);
export const 弹窗 = () => binder(f.addSheet);
export const 按钮 = {
  args: { label: "分享整个谱夹", kind: "solid" },
  argTypes: {
    label: { name: "文字" },
    kind: { name: "样式", control: "inline-radio", options: ["solid", "tinted", "普通"] },
  },
  render: ({ label, kind }) => {
    const box = binder('<button class="pill"></button>');
    const b = box.querySelector("button");
    if (kind !== "普通") b.classList.add(kind);
    b.textContent = label;
    return box;
  },
};
