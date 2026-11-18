# -*- coding: utf-8 -*-
import xml.etree.ElementTree as ET
import html

def build_drawio_xml():
    mxfile = ET.Element('mxfile', host='app.diagrams.net', agent='Antigravity', version='24.0.0')
    diagram = ET.SubElement(mxfile, 'diagram', id='3tier_architecture', name='Трехзвенная архитектура фитнес-клуба')
    model = ET.SubElement(diagram, 'mxGraphModel', 
                         dx='1800', dy='1200', grid='1', gridSize='10', guides='1', 
                         tooltips='1', connect='1', arrows='1', fold='1', page='1', 
                         pageScale='1', pageWidth='3600', pageHeight='2900', math='0', shadow='0')
    root = ET.SubElement(model, 'root')
    ET.SubElement(root, 'mxCell', id='0')
    ET.SubElement(root, 'mxCell', id='1', parent='0')
    return mxfile, root

print('Script generator template ready')
