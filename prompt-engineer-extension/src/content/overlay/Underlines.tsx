import { h, Component } from 'preact';
import type { RangeRect, TextRange } from '@/shared/types';

interface UnderlineProps {
  ranges: Array<{
    range: TextRange;
    rects: RangeRect[];
    ruleId: string;
    severity: 'info' | 'warn' | 'error';
  }>;
  onRangeClick?: (ruleId: string, range: TextRange) => void;
}

export class Underlines extends Component<UnderlineProps> {
  private container: HTMLDivElement | null = null;

  componentDidMount() {
    this.updateContainer();
  }

  componentDidUpdate() {
    this.updateContainer();
  }

  private updateContainer() {
    if (!this.container) return;

    // Position container to cover the entire viewport
    const container = this.container;
    container.style.position = 'fixed';
    container.style.top = '0';
    container.style.left = '0';
    container.style.width = '100vw';
    container.style.height = '100vh';
    container.style.pointerEvents = 'none';
    container.style.zIndex = '2147483647'; // Max z-index
    container.style.overflow = 'hidden';
  }

  private getSeverityStyle(severity: string) {
    const styles = {
      info: { color: '#3B82F6', opacity: 0.7 },
      warn: { color: '#F59E0B', opacity: 0.8 },
      error: { color: '#EF4444', opacity: 0.9 }
    };
    return styles[severity as keyof typeof styles] || styles.info;
  }

  private handleRangeClick = (ruleId: string, range: TextRange, event: any) => {
    event.stopPropagation();
    if (this.props.onRangeClick) {
      this.props.onRangeClick(ruleId, range);
    }
  };

  render() {
    const { ranges } = this.props;
    
    if (!ranges.length) return null;

    return (
      <div 
        ref={el => { this.container = el; }}
        style={{ 
          position: 'fixed', 
          top: 0, 
          left: 0, 
          pointerEvents: 'none',
          zIndex: 2147483647
        }}
      >
        <svg
          width="100vw"
          height="100vh"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            pointerEvents: 'none',
            zIndex: 2147483647
          }}
        >
          {ranges.map((item, i) => 
            item.rects.map((rect, j) => {
              const style = this.getSeverityStyle(item.severity);
              const y = rect.top + rect.height - 2;
              
              return (
                <g key={`${i}-${j}`}>
                  {/* Subtle highlight background */}
                  <rect
                    x={rect.left}
                    y={rect.top}
                    width={rect.width}
                    height={rect.height}
                    fill={style.color}
                    opacity={0.1}
                    rx={2}
                    style={{ cursor: 'pointer', pointerEvents: 'auto' }}
                    onClick={(e) => this.handleRangeClick(item.ruleId, item.range, e as any)}
                  />
                  
                  {/* Wavy underline */}
                  <path
                    d={this.createWavyPath(rect.left, y, rect.width)}
                    stroke={style.color}
                    strokeWidth={2}
                    fill="none"
                    opacity={style.opacity}
                    strokeDasharray={item.severity === 'error' ? '0' : '3,2'}
                    style={{ pointerEvents: 'none' }}
                  />
                </g>
              );
            })
          )}
        </svg>
      </div>
    );
  }

  private createWavyPath(x: number, y: number, width: number): string {
    const waveHeight = 2;
    const waveLength = 4;
    const numWaves = Math.ceil(width / waveLength);
    
    let path = `M ${x} ${y}`;
    
    for (let i = 0; i < numWaves; i++) {
      const waveX = x + i * waveLength;
      const maxX = Math.min(waveX + waveLength, x + width);
      
      if (maxX > waveX) {
        const midX = waveX + (maxX - waveX) / 2;
        const waveY = y + (i % 2 === 0 ? -waveHeight : waveHeight);
        path += ` Q ${midX} ${waveY} ${maxX} ${y}`;
      }
    }
    
    return path;
  }
}
