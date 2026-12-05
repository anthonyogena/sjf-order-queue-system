import { describe, expect, it } from 'vitest'
import {
  calculateJobEstimate,
  detectCategoryFromFilename,
  formatCustomSpecsSummary,
  isAcceptedFileExtension,
} from './pricing'

describe('calculateJobEstimate', () => {
  it('computes Document Print burst time and PHP price for B&W and Colored duplex', () => {
    const bw = calculateJobEstimate({
      category: 'Document Print',
      pages: 12,
      copies: 2,
      colorMode: 'BW',
      paperSize: 'A4',
      duplex: false,
    })
    expect(bw.burstMinutes).toBe(3)
    expect(bw.pricePhp).toBe(72)
    expect(bw.specsSummary).toContain('12 pages × 2 copies')

    const colorDuplex = calculateJobEstimate({
      category: 'Document Print',
      pages: 16,
      copies: 1,
      colorMode: 'COLOR',
      paperSize: 'SHORT',
      duplex: true,
    })
    expect(colorDuplex.burstMinutes).toBe(1)
    expect(colorDuplex.pricePhp).toBe(160)
  })

  it('computes Photo Batch burst time and PHP price across ID packages and standard sizes', () => {
    const id1x1 = calculateJobEstimate({
      category: 'Photo Batch',
      photoSize: '1x1_ID',
      quantity: 1,
      finish: 'GLOSSY',
    })
    expect(id1x1.burstMinutes).toBe(1)
    expect(id1x1.pricePhp).toBe(20)
    expect(id1x1.specsSummary).toContain('1x1 ID Package (8 pcs)')

    const id2x2 = calculateJobEstimate(
      {
        category: 'Photo Batch',
        photoSize: '2x2_ID',
        quantity: 2,
        finish: 'MATTE',
      },
      'White background',
    )
    expect(id2x2.burstMinutes).toBe(2)
    expect(id2x2.pricePhp).toBe(50)
    expect(id2x2.specsSummary).toContain('2x2 ID Package (4 pcs)')
    expect(id2x2.specsSummary).toContain('Note: White background')

    const passport = calculateJobEstimate({
      category: 'Photo Batch',
      photoSize: 'PASSPORT',
      quantity: 1,
      finish: 'GLOSSY',
    })
    expect(passport.pricePhp).toBe(30)
    expect(passport.specsSummary).toContain('Passport Size (4 pcs)')

    const batch4x6 = calculateJobEstimate({
      category: 'Photo Batch',
      photoSize: '4x6',
      quantity: 4,
      finish: 'GLOSSY',
    })
    expect(batch4x6.burstMinutes).toBe(3)
    expect(batch4x6.pricePhp).toBe(60)

    const batchA4 = calculateJobEstimate({
      category: 'Photo Batch',
      photoSize: 'A4',
      quantity: 3,
      finish: 'MATTE',
    })
    expect(batchA4.burstMinutes).toBe(5)
    expect(batchA4.pricePhp).toBe(135)
  })

  it('computes 3D Print burst time (min 5) and PHP price for PLA/PETG/ABS', () => {
    const draftPla = calculateJobEstimate({
      category: '3D Print',
      material: 'PLA',
      filamentGrams: 5,
      quality: 'DRAFT',
    })
    expect(draftPla.burstMinutes).toBe(5)
    expect(draftPla.pricePhp).toBe(90)

    const fineAbs = calculateJobEstimate({
      category: '3D Print',
      material: 'ABS',
      filamentGrams: 50,
      quality: 'FINE',
    })
    expect(fineAbs.burstMinutes).toBe(70)
    expect(fineAbs.pricePhp).toBe(650)
  })

  it('computes CNC Milling burst time and PHP price for Acrylic, Plywood, and 6061 Aluminum', () => {
    const acrylic2d = calculateJobEstimate({
      category: 'CNC Milling',
      stockMaterial: 'ACRYLIC',
      complexity: '2D_CUT',
    })
    expect(acrylic2d.burstMinutes).toBe(25)
    expect(acrylic2d.pricePhp).toBe(120)

    const alu3d = calculateJobEstimate({
      category: 'CNC Milling',
      stockMaterial: 'ALUMINUM',
      complexity: '3D_RELIEF',
    })
    expect(alu3d.burstMinutes).toBe(90)
    expect(alu3d.pricePhp).toBe(420)
  })
})

describe('file extension category detection', () => {
  it('maps supported extensions to PrintForge machine categories', () => {
    expect(detectCategoryFromFilename('thesis.pdf')).toBe('Document Print')
    expect(detectCategoryFromFilename('handout.DOCX')).toBe('Document Print')
    expect(detectCategoryFromFilename('proofs.jpg')).toBe('Photo Batch')
    expect(detectCategoryFromFilename('mount.stl')).toBe('3D Print')
    expect(detectCategoryFromFilename('enclosure.3mf')).toBe('3D Print')
    expect(detectCategoryFromFilename('plate.dxf')).toBe('CNC Milling')
    expect(detectCategoryFromFilename('toolpath.gcode')).toBe('CNC Milling')
    expect(detectCategoryFromFilename('panel.svg')).toBe('CNC Milling')
    expect(isAcceptedFileExtension('toolpath.gcode')).toBe(true)
    expect(isAcceptedFileExtension('panel.svg')).toBe(true)
    expect(isAcceptedFileExtension('cad_bundle.zip')).toBe(true)
    expect(isAcceptedFileExtension('assembly.step')).toBe(true)
    expect(isAcceptedFileExtension('mesh.obj')).toBe(true)
    expect(isAcceptedFileExtension('malware.exe')).toBe(false)
    expect(formatCustomSpecsSummary('200x150mm matte black acrylic')).toBe(
      'Custom Request · 200x150mm matte black acrylic',
    )
  })
})
