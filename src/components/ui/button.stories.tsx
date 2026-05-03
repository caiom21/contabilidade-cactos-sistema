import type { Meta, StoryObj } from "@storybook/react";
import { Button } from "./button";
import { Loader2, Send, Trash2 } from "lucide-react";

const meta: Meta<typeof Button> = {
  title: "UI/Button",
  component: Button,
  tags: ["autodocs"],
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "outline", "secondary", "ghost", "destructive", "link", "neon"],
    },
    size: {
      control: "select",
      options: ["xs", "sm", "default", "lg", "icon", "icon-xs", "icon-sm", "icon-lg"],
    },
    isLoading: { control: "boolean" },
    disabled:  { control: "boolean" },
  },
};

export default meta;
type Story = StoryObj<typeof Button>;

export const Default: Story = {
  args: { children: "Salvar Documento" },
};

export const Outline: Story = {
  args: { variant: "outline", children: "Cancelar" },
};

export const Neon: Story = {
  args: { variant: "neon", children: "Iniciar Captura SEFAZ" },
};

export const Destructive: Story = {
  args: { variant: "destructive", children: "Remover Cliente" },
};

export const Ghost: Story = {
  args: { variant: "ghost", children: "Ver todos" },
};

export const Loading: Story = {
  args: { isLoading: true, loadingText: "Processando...", children: "Processar" },
};

export const Disabled: Story = {
  args: { disabled: true, children: "Indisponível" },
};

export const WithIcon: Story = {
  args: { children: (<><Send className="w-4 h-4 mr-2" />Enviar</>) as any },
};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3 items-center">
      <Button variant="default">Default</Button>
      <Button variant="outline">Outline</Button>
      <Button variant="secondary">Secondary</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="neon">Neon</Button>
      <Button variant="destructive">Destructive</Button>
      <Button variant="link">Link</Button>
    </div>
  ),
};

export const AllSizes: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3 items-center">
      <Button size="xs">Extra Small</Button>
      <Button size="sm">Small</Button>
      <Button size="default">Default</Button>
      <Button size="lg">Large</Button>
      <Button size="icon"><Trash2 className="w-4 h-4" /></Button>
    </div>
  ),
};
