import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { docsSchema } from '@astrojs/starlight/schema';

export const collections = {
	docs: defineCollection({
		// Starlight 自带的 docsLoader 只排除「_ 开头的文件名」，不排除「_ 开头的目录」。
		// 本项目有 _Excalidraw / _template 等目录，这里用负向模式补回。
		loader: glob({
			base: './src/content/docs',
			pattern: ['**/[^_]*.{md,mdx}', '!**/_*/**'],
		}),
		schema: docsSchema(),
	}),
};
