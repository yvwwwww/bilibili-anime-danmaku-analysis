import type { Metadata } from 'next';
import { Inspector } from 'react-dev-inspector';
import './globals.css';

export const metadata: Metadata = {
  title: 'B站动漫弹幕分析 | 弹幕文化研究所',
  description: '深度分析B站动漫视频弹幕数据，洞察用户兴趣焦点与情感倾向',
  keywords: ['B站', '动漫', '弹幕分析', '情感分析', '数据可视化'],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="antialiased min-h-screen bg-[#0B1120]">
        <Inspector />
        {children}
      </body>
    </html>
  );
}
