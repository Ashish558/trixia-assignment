export type BlockType =
  | 'header'
  | 'paragraph'
  | 'image'
  | 'button'
  | 'divider'
  | 'column'
  | 'rawHtml';

export interface TextAppearance {
  textAlign?: 'left' | 'center' | 'right';
  fontSize?: number;
  color?: string;
}

export interface ButtonAppearance {
  fontSize?: number;
  color?: string;
  backgroundColor?: string;
  padding?: 'compact' | 'regular' | 'large';
  borderRadius?: number;
}

export interface SerializedBlock {
  text: string;
  type: BlockType;
  alt?: string;
  textAppearance?: TextAppearance;
  buttonAppearance?: ButtonAppearance;
}

export type BlockUpdate = Partial<Pick<
  SerializedBlock, 'text' | 'alt' | 'textAppearance' | 'buttonAppearance'
>>;

export type EditorBlock = SerializedBlock & {
  id: string;
};

export interface TemplateLongValue {
  $numberLong: string;
}

export interface TemplateDateValue {
  $date: string;
}

export interface EmailTemplate {
  _id: string;
  orgId?: string;
  name: string;
  description: string;
  status: string;
  version?: TemplateLongValue;
  folderId?: string;
  assetId?: string;
  blocks: SerializedBlock[];
  styles: string;
  metadata: Record<string, unknown>;
  createdBy?: string;
  createdAt?: TemplateDateValue;
  updatedAt?: TemplateDateValue;
  _class?: string;
  [extra: string]: unknown;
}

export type ViewportMode = 'desktop' | 'mobile';

export interface ActiveEditorState {
  activeTemplateId: string | null;
  selectedBlockId?: string | null;
  activeCodeTab?: 'html' | 'css';
}

export interface UiPrefs {
  viewport: ViewportMode;
  searchQuery?: string;
}
